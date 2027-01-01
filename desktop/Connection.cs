using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Web.Script.Serialization;
using Data = System.Collections.Generic.Dictionary<string, object>;

namespace ZooCity {
    // Exactly one outstanding frame keeps memory bounded even during a cold
    // start, a resize or a large city import. Stream I/O stays off the UI thread.
    sealed class Connection : IDisposable {
        readonly Process process;
        readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 4194304 };
        readonly StringBuilder errors = new StringBuilder();
        readonly Stream output;
        readonly StreamWriter input;
        readonly string log;
        public byte[] Pixels { get; private set; }

        public Connection(string root, string smokeLog) {
            log = smokeLog;
            var start = new ProcessStartInfo {
                FileName = Path.Combine(root, @"runtime\node.exe"),
                Arguments = "desktop/engine.mjs",
                WorkingDirectory = root,
                CreateNoWindow = true,
                WindowStyle = ProcessWindowStyle.Hidden,
                UseShellExecute = false,
                RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true
            };
            start.EnvironmentVariables.Remove("NODE_OPTIONS");
            start.EnvironmentVariables.Remove("NODE_PATH");
            process = new Process { StartInfo = start };
            process.ErrorDataReceived += (s, e) => {
                if (e.Data != null) lock(errors) {
                    if (errors.Length < 4096) errors.AppendLine(e.Data);
                }
            };
            process.Start();
            process.BeginErrorReadLine();
            input = new StreamWriter(process.StandardInput.BaseStream, new UTF8Encoding(false)) { AutoFlush = true };
            output = process.StandardOutput.BaseStream;
            if (log != null) File.AppendAllText(log, String.Format(
                "Zoo City desktop smoke renderer | {0} | pid {1} | {2:o} | cwd {3} | {4} | port none | expires with smoke run | close stdin\n",
                start.FileName,process.Id,process.StartTime.ToUniversalTime(),root,start.Arguments));
        }

        void Read(byte[] bytes, int count) {
            int i = 0;
            while (i < count) {
                int n = output.Read(bytes,i,count-i);
                if (n == 0) {
                    lock(errors) throw new IOException("The game engine stopped. " + errors.ToString());
                }
                i += n;
            }
        }

        public Data Request(int width, int height, object[] events) {
            input.WriteLine(json.Serialize(new { width, height, events }));
            var prefix = new byte[4];
            Read(prefix,4);
            int length = BitConverter.ToInt32(prefix,0);
            if (length < 2 || length > json.MaxJsonLength) throw new InvalidDataException("Invalid city response.");
            var header = new byte[length];
            Read(header,length);
            var reply = json.Deserialize<Data>(Encoding.UTF8.GetString(header));
            int bytes = (int)reply["bytes"];
            if (bytes != 0) {
                if (bytes != width * height * 4) throw new InvalidDataException("Invalid map dimensions.");
                if (Pixels == null || Pixels.Length != bytes) Pixels = new byte[bytes];
                Read(Pixels,bytes);
            }
            return reply;
        }

        public void Dispose() {
            try { input.Dispose(); } catch (IOException) { }
            // The engine closes its worker on EOF. Do not kill an active save.
            bool stopped = process.WaitForExit(10000);
            if (log != null) File.AppendAllText(log, "Engine exited = " + stopped +
                (stopped ? ", code " + process.ExitCode : "") + "\n" + errors.ToString());
            output.Dispose();
            process.Dispose();
        }
    }
}
