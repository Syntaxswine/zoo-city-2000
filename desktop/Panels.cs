using System;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using Data = System.Collections.Generic.Dictionary<string, object>;
using Rectangle = System.Windows.Shapes.Rectangle;

namespace ZooCity {
    partial class Game {
        BitmapImage Icon(string id) {
            if (!icons.ContainsKey(id)) {
                var bitmap = new BitmapImage();
                bitmap.BeginInit();
                bitmap.CacheOption = BitmapCacheOption.OnLoad;
                bitmap.UriSource = new Uri(Path.Combine(Root,"icons",id+".png"));
                bitmap.EndInit();
                bitmap.Freeze();
                icons[id]=bitmap;
            }
            return icons[id];
        }

        StackPanel ToolFace(string id, string label) {
            var items = new StackPanel();
            items.Children.Add(new Image {Source=Icon(id),Width=24,Height=24});
            items.Children.Add(new TextBlock {Text=label, HorizontalAlignment=HorizontalAlignment.Center});
            return items;
        }

        void BuildList() {
            if (menus==null || sections.SelectedIndex<0) return;
            var list=Find<StackPanel>("Tools");
            list.Children.Clear();
            foreach (Data item in menus[sections.SelectedIndex].List("tools")) {
                string id=item.Text("id"), locked=item.Text("locked");
                int level=(int)item["density"];
                var panel = new DockPanel();
                var price = new TextBlock {Text=item.Text("cost"),FontSize=11,VerticalAlignment=VerticalAlignment.Center};
                DockPanel.SetDock(price,Dock.Right);
                panel.Children.Add(price);
                panel.Children.Add(new Image {Source=Icon(id),Width=23,Height=23, Margin=new Thickness(0,0,8,0)});
                panel.Children.Add(new TextBlock {Text=item.Text("label"),TextWrapping=TextWrapping.Wrap,
                    FontSize=12,Margin=new Thickness(0,0,2,0),VerticalAlignment=VerticalAlignment.Center});
                var row = new Button {Tag=item,Content=panel,HorizontalContentAlignment=HorizontalAlignment.Stretch,
                    Padding=new Thickness(7,7,7,7),Margin=new Thickness(1,1,1,1),BorderThickness=new Thickness(0),
                    ToolTip = locked.Length>0 ? locked : item.Text("hint"),IsEnabled=locked.Length==0};
                ToolTipService.SetShowOnDisabled(row,true);
                row.Click += (s,e)=>Select(id,level,item.Text("hint"));
                list.Children.Add(row);
            }
            Find<ScrollViewer>("ToolsScroll").ScrollToTop();
            PaintSelection();
        }

        void PaintSelection() {
            foreach (Button button in Find<StackPanel>("Tools").Children.Cast<Button>().Concat(new[]{Btn("Inspect"),Btn("Bulldoze")})) {
                var entry = button.Tag as Data;
                bool active = entry == null ? button.Name.ToLowerInvariant()==tool :
                    entry.Text("id")==tool && (int)entry["density"]==density;
                button.Foreground=active?Paper:Ink;
                button.Background=active?Ink:entry==null?Paper:Brushes.Transparent;
            }
            Label("Tool",tool=="inspect"?"Inspect":tool=="bulldoze"?"Bulldoze":
                menus.SelectMany(m=>m.List("tools")).Cast<Data>().First(t=>t.Text("id")==tool && (int)t["density"]==density).Text("label"));
        }

        void Select(string id, int level, string help) {
            if (!ready) return;
            tool=id; density=level; hint=help;
            Send(new {type="tool",id,density});
            PaintSelection();
            Find<Image>("Map").Focus();
            flashUntil=DateTime.MinValue;
        }

        void Demand(Data values) {
            var panel = Find<StackPanel>("Demand");
            panel.Children.Clear();
            int i=0;
            foreach (object value in values.List("demand")) {
                var row = new StackPanel {Orientation=Orientation.Horizontal, Margin=new Thickness(0,2,0,2)};
                double v=double.Parse((string)value,System.Globalization.CultureInfo.InvariantCulture);
                row.Children.Add(new TextBlock {Width=83,FontSize=12,Text=new[]{"Residential","Commercial","Industrial"}[i]});
                var bar = new Canvas {Width=77,Height=8,Background=Color("#E1D9BD")};
                double length=Math.Min(38,Math.Abs(v)*70);
                var fill=new Rectangle {Width=length,Height=8,Fill=Color(v<0?"#B95039":new[]{"#388669","#47748B","#CB8F38"}[i])};
                Canvas.SetLeft(fill,38-(v<0?length:0));
                bar.Children.Add(fill);
                var mid=new Rectangle {Height=12,Width=1,Fill=Color("#948A68")};
                Canvas.SetTop(mid,-2);
                Canvas.SetLeft(mid,38);
                bar.Children.Add(mid);
                row.Children.Add(bar);
                row.Children.Add(new TextBlock {Width=44,FontSize=12,TextAlignment=TextAlignment.Right,Text=v.ToString("+0.00;-0.00;0.00")});
                panel.Children.Add(row);
                ++i;
            }
        }

        void SetCity(Data reply) {
            city=(Data)reply["city"];
            if (reply.Yes("reset")) {
                ready=true;
                hint="";
                tool="inspect"; density=1;
                selecting=true;
                layers.SelectedIndex=0;
                selecting=false;
                Find<TextBlock>("Loading").Visibility=Visibility.Collapsed;
                flashUntil=DateTime.MinValue;
                window.Title="Zoo City 2000  —  "+city.Text("seed");
            }
            if (reply.ContainsKey("menus")) {
                int index=Math.Max(0,sections.SelectedIndex);
                menus=reply.List("menus").Cast<Data>().ToArray();
                sections.ItemsSource=menus.Select(m=>m.Text("name")).ToArray();
                sections.SelectedIndex=index;
            }
            foreach (var id in new[]{"Cash","Residents","Approval","Date","Net","Water","Power","Headline"})
                Label(id,city.Text(id.ToLowerInvariant()));
            Find<TextBlock>("Net").Foreground=city.Text("net").StartsWith("−")?Color("#FFA98B"):Paper;
            Label("Name",city.Text("seed"));
            Label("Mode",city.Text("mode").ToUpperInvariant()+"    ·    "+city["size"]+" × "+city["size"]);
            Label("Story",city.Text("report"));
            Demand(city);
            int size=(int)city["size"];
            var atlas=BitmapSource.Create(size,size,96,96,PixelFormats.Bgr32,null,
                Convert.FromBase64String(reply.Text("atlas")),4*size);
            Find<Image>("Atlas").Source=atlas;
            if (city["choice"]!=null && smoke==null) Decision((Data)city["choice"]);
        }

        string lastActions = "";
        void Lot(Data info) {
            Label("Lot",info.Text("name"));
            Label("Info",info.Text("text"));
            var buttons=Find<WrapPanel>("Actions");
            string actionKey=info.Text("name")+String.Join(" ",info.List("actions").Cast<Data>().Select(a=>a.Text("label")));
            if (actionKey==lastActions) return;
            lastActions=actionKey;
            buttons.Children.Clear();
            foreach (Data action in info.List("actions")) {
                var button = new Button {Content=action.Text("label"),Margin=new Thickness(0,5,4,0),Padding=new Thickness(6,4,6,4),FontSize=12};
                button.Click += (s,e)=>Send(new {type="edit",op=action["op"]});
                buttons.Children.Add(button);
            }
        }

        void Update(Data reply) {
            pending=(int)reply["pending"];
            changed=reply.Yes("changed");
            if (reply.Yes("saved")) saving=false;
            if (reply.ContainsKey("error")) {
                saving=false;
                if (smoke!=null) throw new Exception(reply.Text("error"));
                if (!ready) Label("Loading","Open a city or start a new one.");
                else Find<TextBlock>("Loading").Visibility=Visibility.Collapsed;
                MessageBox.Show(window,reply.Text("error"),"Zoo City 2000",MessageBoxButton.OK,MessageBoxImage.Warning);
            }
            if (reply.ContainsKey("message")) ShowStatus(reply.Text("message"));
            if (reply.ContainsKey("city")) SetCity(reply);
            if (!ready || !reply.ContainsKey("speed")) return;
            speed=(int)reply["speed"];
            paused=reply.Yes("paused");
            Btn("Pause").Content=paused?"▶   Play":"Ⅱ   Pause";
            Btn("Next").IsEnabled=paused && city["choice"]==null;
            Btn("Speed").Content=speed+"×";
            Btn("Light").Content=reply.Text("light")=="night"?"☾  Night":reply.Text("light")=="day"?"☀  Day":"◐  Auto";
            Btn("Mist").Background=reply.Yes("mist")?Color("#DBE9DC"):Paper;
            if ((int)reply["bytes"]>0) {
                int width=(int)reply["width"], height=(int)reply["height"];
                if (map==null || map.PixelWidth!=width || map.PixelHeight!=height) {
                    map=new WriteableBitmap(width,height,96,96,PixelFormats.Bgr32,null);
                    Find<Image>("Map").Source=map;
                }
                map.WritePixels(new Int32Rect(0,0,width,height),engine.Pixels,width*4,0);
                Btn("Fit").Content=reply.Text("zoom");
                var xy=reply.List("centreTile").Select(v=>Convert.ToDouble(v)).ToArray();
                var marker=Find<Rectangle>("Locator");
                Canvas.SetLeft(marker,148*xy[0]/(int)city["size"]-6);
                Canvas.SetTop(marker,148*xy[1]/(int)city["size"]-6);
                Lot((Data)reply["info"]);
            }
            var status = DateTime.UtcNow<flashUntil ? flash : reply.Text("text");
            if (status.Length==0) status=hint.Length>0 ? hint : "Click a lot to inspect  ·  Drag to pan  ·  Scroll to zoom";
            Label("Status",status);
            Find<TextBlock>("Status").ToolTip=status;
        }
    }
}
