using System;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using Microsoft.Win32;
using Data = System.Collections.Generic.Dictionary<string, object>;

namespace ZooCity {
    partial class Game {
        bool ConfirmDiscard(string action) {
            return (!changed && pending==0 && paused && events.Count==0) ||
                MessageBox.Show(window,"Unsaved changes will be lost. Do you want to "+action+"?",
                    "Zoo City 2000",MessageBoxButton.YesNo,MessageBoxImage.Warning,MessageBoxResult.No)==MessageBoxResult.Yes;
        }

        void Modal(Action show) {
            if (dialog) return;
            dialog=true;
            try { show(); }
            finally { dialog=false; }
        }

        bool Sheet(string title, StackPanel body, string ok, string cancel=null, bool allowed=true) {
            var form = new Window {Title="Zoo City 2000",Owner=window,Width=450,MaxHeight=SystemParameters.WorkArea.Height*.86,
                WindowStartupLocation=WindowStartupLocation.CenterOwner,ShowInTaskbar=false,ResizeMode=ResizeMode.NoResize,
                SizeToContent=SizeToContent.Height,Background=Paper,Foreground=Ink,FontFamily=window.FontFamily,FontSize=14};
            var panel = new DockPanel {Margin=new Thickness(22)};
            var h=new TextBlock {Text=title,Style=(Style)window.FindResource("Heading"),Margin=new Thickness(0,0,0,12)};
            DockPanel.SetDock(h,Dock.Top);
            panel.Children.Add(h);
            var controls=new WrapPanel {Margin=new Thickness(0,16,0,0),HorizontalAlignment=HorizontalAlignment.Right};
            DockPanel.SetDock(controls,Dock.Bottom);
            if (cancel!=null) controls.Children.Add(new Button {Content=cancel,IsCancel=true,Style=(Style)window.FindResource(typeof(Button))});
            var confirm=new Button {Content=ok,IsDefault=true,IsEnabled=allowed,Style=(Style)window.FindResource("Dark")};
            confirm.Click += (s,e)=>form.DialogResult=true;
            controls.Children.Add(confirm);
            panel.Children.Add(controls);
            panel.Children.Add(new ScrollViewer {Content=body,VerticalScrollBarVisibility=ScrollBarVisibility.Auto});
            form.Content=panel;
            bool result=false;
            Modal(()=>result=form.ShowDialog()==true);
            return result;
        }

        TextBlock Line(string text,bool bold=false) {
            return new TextBlock {Text=text,TextWrapping=TextWrapping.Wrap,FontWeight=bold?FontWeights.Bold:FontWeights.Normal,
                Foreground=Ink,Margin=new Thickness(0,3,0,6),LineHeight=20};
        }

        void NewCity() {
            if (saving) return;
            var p=new StackPanel();
            var seed=new TextBox {Text="Juniper Falls",Padding=new Thickness(6),MaxLength=48};
            var mode=new ComboBox {ItemsSource=new[]{"Free play","Campaign"},SelectedIndex=0,Padding=new Thickness(5)};
            var size=new ComboBox {ItemsSource=new[]{"128 × 128","64 × 64"},SelectedIndex=0,Padding=new Thickness(5)};
            p.Children.Add(Line("City name and map seed",true));
            p.Children.Add(seed);
            p.Children.Add(Line("Mode",true)); p.Children.Add(mode);
            p.Children.Add(Line("Map size",true)); p.Children.Add(size);
            p.Children.Add(Line("The same name and map size give you the same starting terrain."));
            if (Sheet("Found a city",p,"Begin","Cancel") && ConfirmDiscard("start a new city")) {
                Send(new {type="new",seed=seed.Text.Trim().Length==0?"Juniper Falls":seed.Text.Trim(),
                    size=size.SelectedIndex==0?128:64,campaign=mode.SelectedIndex==1});
            }
        }

        void Open() {
            if (saving) return;
            var picker=new OpenFileDialog {Title="Open a Zoo City save",Filter="Zoo City files (*.json)|*.json|All files|*.*"};
            Modal(()=> {
                if (picker.ShowDialog(window)==true && ConfirmDiscard("open a different city")) {
                    Label("Loading","Opening the city…");
                    Find<TextBlock>("Loading").Visibility=Visibility.Visible;
                    Send(new {type="open",path=picker.FileName});
                }
            });
        }

        void Save() {
            if (!ready || saving) return;
            var name=String.Join("-",city.Text("seed").Split(Path.GetInvalidFileNameChars()));
            var picker=new SaveFileDialog {Title="Save a city copy",Filter="Zoo City files (*.json)|*.json",
                FileName=name+" - "+city.Text("date")+".json",DefaultExt=".json",AddExtension=true,OverwritePrompt=true};
            Modal(()=> {
                if (picker.ShowDialog(window)==true) {
                    saving=true;
                    Send(new {type="save",path=picker.FileName});
                }
            });
        }

        void Decision(Data choice) {
            string yes=choice.Text("accept"), no=choice.Text("decline");
            var body=new StackPanel();
            body.Children.Add(Line(choice.Text("text")));
            if (!city.Yes("afford")) body.Children.Add(Line("The treasury cannot cover this cost.",true));
            bool accept=Sheet(choice.Text("title"),body,yes==""?"Accept":yes,no==""?"Decline":no,city.Yes("afford"));
            Send(new {type="edit",op=new {kind="choice",accept}});
        }

        void Reports() {
            if (!ready) return;
            var body = new StackPanel();
            body.Children.Add(Line(city.Text("mode")+"   ·   "+city.Text("date"),true));
            body.Children.Add(Line(city.Text("report")));
            foreach (Data goal in city.List("goals")) {
                string progress=goal.Text("unit")=="flag"?"":"   "+goal["value"]+" / "+goal["target"];
                body.Children.Add(Line((goal.Yes("met")?"✓   ":"○   ")+goal["label"]+progress,true));
                if (!goal.Yes("met")) body.Children.Add(Line(goal.Text("hint")));
            }
            if (city.List("news").Any()) {
                body.Children.Add(Line("This month",true));
                foreach (var news in city.List("news")) body.Children.Add(Line(news.ToString()));
            }
            body.Children.Add(Line("Controls",true));
            body.Children.Add(Line("Space to pause. Use [ and ] to rotate, F to fit the city and the wheel to zoom. Right-drag to pan with any tool. Click the overview to travel."));
            body.Children.Add(Line("I inspects, B bulldozes and 5 builds roads. Use 1, 2 and 3 for light zoning. Ctrl+Z undoes the last change this month. Ctrl+S saves a copy."));
            Sheet(city.Text("headline"),body,"Close");
        }

        void TaxRates() {
            if (!ready) return;
            var rates=(Data)city["rates"];
            var choices=new ComboBox[3];
            string[] keys={"R","C","I"};
            var body=new StackPanel();
            for (int i=0;i<3;i++) {
                var name=new[]{"Residential","Commercial","Industrial"}[i];
                var row=new DockPanel {Margin=new Thickness(0,6,0,6)};
                choices[i]=new ComboBox {ItemsSource=Enumerable.Range(0,21).Select(n=>n+"%").ToArray(),
                    SelectedIndex=(int)rates[keys[i]],Width=110,Padding=new Thickness(5)};
                DockPanel.SetDock(choices[i],Dock.Right);
                row.Children.Add(choices[i]); row.Children.Add(Line(name)); body.Children.Add(row);
            }
            if (Sheet("City tax rates",body,"Apply","Cancel"))
                for (int i=0;i<3;i++) if (choices[i].SelectedIndex!=(int)rates[keys[i]])
                    Send(new {type="edit",op=new {kind="rate",zone=keys[i],value=choices[i].SelectedIndex}});
        }
    }
}
