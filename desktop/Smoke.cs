using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Threading;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using Data = System.Collections.Generic.Dictionary<string, object>;

namespace ZooCity {
    partial class Game {
        // Exercise the packaged engine and WPF controls without displaying a
        // window, starting a server or writing into the player's city.
        int Smoke(string[] args) {
            var root = (FrameworkElement)window.Content;
            var size = new Size(1440,900);
            root.Measure(size);
            root.Arrange(new Rect(size));
            root.UpdateLayout();
            if (args.Length>2) Send(new {type="open",path=Path.GetFullPath(args[2])});
            else Send(new {type="new",seed="Willow Bend",size=128,campaign=true});
            var clock=Stopwatch.StartNew();
            int frames=0, moving=0, startTick=-1, during=0;
            bool profile=args.Contains("--profile");
            Data reply;
            do {
                if (clock.Elapsed.TotalSeconds>90) throw new TimeoutException("City test exceeded 90 seconds");
                reply=engine.Request((int)view.ActualWidth,(int)view.ActualHeight,events.ToArray());
                events.Clear();
                Update(reply);
                root.UpdateLayout();
                if (!ready) { Thread.Sleep(15); continue; }
                if ((int)reply["bytes"]==0) { Thread.Sleep(8); continue; }
                ++frames;
                File.AppendAllText(smoke+".log",String.Format(
                    "{0}ms | month {1} | pending {2} | frame {3:0.0}ms | step {4:0.0}ms\n",
                    clock.ElapsedMilliseconds,city["tick"],pending,reply["renderMs"],reply["stepMs"]));
                if (frames==1) {
                    startTick=(int)city["tick"];
                    Screenshot(root,size);
                    Send(new {type="speed",value=10});
                    Command("pause");
                } else {
                    if (pending>0) ++during;
                    if ((int)city["tick"]>startTick) ++moving;
                    if ((profile ? (int)city["tick"]>=startTick+30 : moving>=12) || city["choice"]!=null) break;
                    Send(new {type="pan",dx=1,dy=0});
                }
            } while (true);
            if (map==null || menus.Length!=6 || (int)city["tick"]<=startTick)
                throw new Exception("City clock or interface failed");
            File.AppendAllText(smoke+".log","Frames with a pending command = "+during+"\n");
            // Use the same button events as a player. No disk changes to the city.
            Send(new {type="pause",value=true});
            Btn("CW").RaiseEvent(new RoutedEventArgs(System.Windows.Controls.Button.ClickEvent));
            Btn("Plus").RaiseEvent(new RoutedEventArgs(System.Windows.Controls.Button.ClickEvent));
            sections.SelectedIndex=1;
            Select("road",1,"");
            Send(new {type="move",x=320,y=315});
            var rotated=engine.Request((int)view.ActualWidth,(int)view.ActualHeight,events.ToArray());
            Update(rotated);
            if (!paused || rotated.Text("zoom")!="2×" || (int)rotated["rotation"]!=1 || rotated.Text("tool")!="road")
                throw new Exception("Camera or tool commands failed");
            File.AppendAllText(smoke+".log","Controls passed\n");
            return 0;
        }

        void Screenshot(FrameworkElement root, Size size) {
            var target=new RenderTargetBitmap((int)size.Width,(int)size.Height,96,96,PixelFormats.Pbgra32);
            target.Render(root);
            var png=new PngBitmapEncoder();
            png.Frames.Add(BitmapFrame.Create(target));
            using (var f=File.Create(smoke)) png.Save(f);
        }
    }
}
