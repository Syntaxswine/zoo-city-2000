using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using Microsoft.Win32;
using Data = System.Collections.Generic.Dictionary<string, object>;
using Path = System.IO.Path;

[assembly: AssemblyTitle("Zoo City 2000")]
[assembly: AssemblyProduct("Zoo City 2000")]
[assembly: AssemblyDescription("Isometric city builder for Windows")]
[assembly: AssemblyVersion("0.1.0.0")]

namespace ZooCity {
    static class Values {
        public static string Text(this Data d,string key) {
            return d != null && d.ContainsKey(key) ? Convert.ToString(d[key]) : "";
        }
        public static bool Yes(this Data d,string key) {
            return d != null && d.ContainsKey(key) && Convert.ToBoolean(d[key]);
        }
        public static IEnumerable<object> List(this Data d,string key) {
            return ((IEnumerable)d[key]).Cast<object>();
        }
    }

    partial class Game {
        static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
        static readonly Brush Ink = Color("#153D39"), Paper = Color("#FFFCF2");
        static SolidColorBrush Color(string hex) {
            var b = new SolidColorBrush((Color)ColorConverter.ConvertFromString(hex));
            b.Freeze();
            return b;
        }
        static readonly string[] Layers = { "off","lv","pol","crime","dread","use","access","score","watch","knowledge","culture","health","water","power" };
        readonly Window window;
        readonly Connection engine;
        readonly List<object> events = new List<object>();
        readonly DispatcherTimer timer = new DispatcherTimer(DispatcherPriority.Background);
        readonly Dictionary<string,BitmapImage> icons = new Dictionary<string,BitmapImage>();
        readonly string smoke;
        WriteableBitmap map;
        Data city;
        bool busy, changed, paused = true, closing, saving, dialog, ready, selecting;
        int speed = 1, pending, density = 1;
        string tool = "inspect", hint = "", flash = "";
        DateTime flashUntil;
        Grid view;
        ComboBox sections, layers;
        Data[] menus;
        bool press, pan;
        Point down, last;
        T Find<T>(string name) where T:FrameworkElement { return (T)window.FindName(name); }
        Button Btn(string name) { return Find<Button>(name); }
        void Label(string name, string text) { Find<TextBlock>(name).Text = text; }
        void Click(string name,Action action) { Btn(name).Click += (s,e)=>action(); }
        void Send(object e) { events.Add(e); }
        void Command(string type) { Send(new {type}); }
        void ShowStatus(string text) {
            flash = text;
            flashUntil = DateTime.UtcNow.AddSeconds(3);
        }

        [STAThread]
        static int Main(string[] args) {
            string output = args.Length >= 2 && args[0] == "--smoke" ? Path.GetFullPath(args[1]) : null;
            string log = output == null ? null : output + ".log";
            try {
                var app = new Application();
                if (log != null) File.WriteAllText(log,"Zoo City 2000 Windows smoke run\n");
                using (var connection = new Connection(Root,log)) {
                    var game = new Game(connection,output);
                    if (output != null) return game.Smoke(args);
                    return app.Run(game.window);
                }
            } catch (Exception e) {
                if (log != null) File.AppendAllText(log,e.ToString()+"\n");
                else MessageBox.Show(e.Message,"Zoo City 2000",MessageBoxButton.OK,MessageBoxImage.Error);
                return 1;
            }
        }

        Game(Connection connection, string testOutput) {
            engine = connection;
            smoke = testOutput;
            using (var layout = Assembly.GetExecutingAssembly().GetManifestResourceStream("Window.xaml"))
                window = (Window)XamlReader.Load(layout);
            view = Find<Grid>("View");
            sections = Find<ComboBox>("Sections");
            layers = Find<ComboBox>("Layers");
            Find<Image>("Crest").Source = Icon("crest");
            Btn("Inspect").Content = ToolFace("inspect","Inspect");
            Btn("Bulldoze").Content = ToolFace("bulldoze","Bulldoze");
            sections.SelectionChanged += (s,e)=>BuildList();
            layers.ItemsSource = new[]{"Map layers","Land value","Pollution","Crime","Dread","Land use","Road access","Growth","Cameras","Education","Culture","Health","Water","Power"};
            layers.SelectedIndex = 0;
            layers.SelectionChanged += (s,e)=> {
                if (!selecting && layers.SelectedIndex >= 0) Send(new {type="layer",value=Layers[layers.SelectedIndex]});
            };
            SetupControls();
            PaintSelection();
            if (smoke != null) return;
            window.Width = Math.Min(1440,SystemParameters.WorkArea.Width);
            window.Height = Math.Min(910,SystemParameters.WorkArea.Height);
            window.Closing += (s,e)=> {
                if (closing && !changed && !saving) return;
                if (saving) { e.Cancel=true; return; }
                if (changed || pending > 0 || !paused) {
                    e.Cancel = !ConfirmDiscard("close Zoo City");
                    if (!e.Cancel) closing = true;
                }
            };
            window.Closed += (s,e)=> { closing=true; timer.Stop(); };
            window.StateChanged += (s,e)=> {
                if (window.WindowState == WindowState.Minimized) Send(new {type="pause",value=true});
            };
            window.ContentRendered += (s,e)=> {
                if (timer.IsEnabled) return;
                Send(new {type="new",seed="Willow Bend",size=128});
                timer.Interval = TimeSpan.FromMilliseconds(16);
                timer.Tick += (a,b)=>Request();
                timer.Start();
            };
        }

        async void Request() {
            if (busy || closing || dialog || view.ActualWidth < 2 || view.ActualHeight < 2) return;
            if (paused && !String.IsNullOrEmpty(flash) && DateTime.UtcNow>=flashUntil) {
                flash="";
                Command("refresh");
            }
            if (ready && paused && pending == 0 && events.Count == 0 && map != null &&
                map.PixelWidth == (int)view.ActualWidth && map.PixelHeight == (int)view.ActualHeight) return;
            if (window.WindowState==WindowState.Minimized && events.Count==0 && pending==0) return;
            busy = true;
            try {
                int width=(int)view.ActualWidth, height=(int)view.ActualHeight;
                var batch = events.ToArray();
                events.Clear();
                var result = await Task.Run(()=>engine.Request(width,height,batch));
                if (!closing) Update(result);
            } catch (Exception ex) {
                timer.Stop();
                if (!closing) MessageBox.Show(window,ex.Message,"City engine",MessageBoxButton.OK,MessageBoxImage.Error);
            } finally {
                busy = false;
            }
        }

        void SetupControls() {
            Click("Inspect",()=>Select("inspect",1,""));
            Click("Bulldoze",()=>Select("bulldoze",1,"Drag to clear land. Occupied lots cannot be undone."));
            Click("Undo",()=>Command("undo"));
            Click("CCW",()=>Send(new {type="rotate",value=-1}));
            Click("CW",()=>Send(new {type="rotate",value=1}));
            Click("Plus",()=>Send(new {type="zoom",value=1}));
            Click("Minus",()=>Send(new {type="zoom",value=-1}));
            Click("Fit",()=>Command("fit"));
            Click("Mist",()=>Command("mist"));
            Click("Light",()=>Command("light"));
            Click("Pause",()=>Command("pause"));
            Click("Next",()=>Command("step"));
            Click("Speed",()=>Send(new {type="speed",value=speed==1?3:speed==3?10:1}));
            Click("Open",Open);
            Click("Save",Save);
            Click("New",NewCity);
            Click("Report",Reports);
            Click("Budget",TaxRates);
            view.SizeChanged += (s,e)=>Command("resize");
            view.MouseWheel += (s,e)=> {
                var p = e.GetPosition(view);
                Send(new {type="zoom",value=Math.Sign(e.Delta),x=p.X,y=p.Y});
            };
            view.MouseDown += (s,e)=> {
                if (!ready) return;
                Find<Image>("Map").Focus();
                down=last=e.GetPosition(view);
                press=true;
                pan=e.ChangedButton!=MouseButton.Left;
                view.CaptureMouse();
                if (!pan && tool!="inspect") Send(new {type="down",x=down.X,y=down.Y});
            };
            view.MouseMove += (s,e)=> {
                var p=e.GetPosition(view);
                if (press && tool=="inspect" && (p-down).Length>3) pan=true;
                if (press && pan) Send(new {type="pan",dx=p.X-last.X,dy=p.Y-last.Y});
                else Send(new {type="move",x=p.X,y=p.Y});
                last=p;
            };
            view.MouseUp += (s,e)=> {
                if (!press) return;
                var p=e.GetPosition(view);
                if (!pan) Send(new {type="up",x=p.X,y=p.Y,shift=Keyboard.Modifiers.HasFlag(ModifierKeys.Shift)});
                press=false;
                view.ReleaseMouseCapture();
            };
            view.LostMouseCapture += (s,e)=> { if (press) { press=false; Command("cancel"); } };
            view.MouseLeave += (s,e)=> { if (!press) Command("leave"); };
            var atlas = Find<Canvas>("AtlasBox");
            atlas.MouseLeftButtonDown += (s,e)=> {
                if (!ready) return;
                var p=e.GetPosition(atlas);
                var size=(int)city["size"];
                Send(new {type="visit",x=(int)(p.X*size/148),y=(int)(p.Y*size/148)});
            };
            window.PreviewKeyDown += (s,e)=> {
                if (sections.IsDropDownOpen || layers.IsDropDownOpen || !ready) return;
                var ctrl=Keyboard.Modifiers.HasFlag(ModifierKeys.Control);
                if (ctrl && e.Key==Key.S) Save();
                else if (ctrl && e.Key==Key.O) Open();
                else if (ctrl && e.Key==Key.N) NewCity();
                else if (ctrl && e.Key==Key.Z) Command("undo");
                else if (ctrl) return;
                else if (e.Key==Key.Space && !e.IsRepeat) Command("pause");
                else if (e.Key==Key.Escape || e.Key==Key.I) Select("inspect",1,"");
                else if (e.Key==Key.B) Select("bulldoze",1,"Drag to clear land.");
                else if (e.Key==Key.F) Command("fit");
                else if (e.Key==Key.OemOpenBrackets || e.Key==Key.OemCloseBrackets)
                    Send(new {type="rotate",value=e.Key==Key.OemOpenBrackets?-1:1});
                else if (e.Key==Key.Left || e.Key==Key.Up || e.Key==Key.Right || e.Key==Key.Down)
                    Send(new {type="pan",dx=e.Key==Key.Left?48:e.Key==Key.Right?-48:0,dy=e.Key==Key.Up?48:e.Key==Key.Down?-48:0});
                else if (e.Key==Key.D5) Select("road",1,"Drag to lay a road. Hold Shift for a straight line.");
                else if (e.Key==Key.D1 || e.Key==Key.D2 || e.Key==Key.D3)
                    Select(e.Key==Key.D1?"R":e.Key==Key.D2?"C":"I",1,"Drag to zone light lots.");
                else return;
                e.Handled=true;
            };
        }
    }
}
