using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace VoiceTtsHelper
{
    // Something the website wants to know, from VoiceStudio or from the shared folders.
    sealed class StudioTask
    {
        public string Id;
        public string Method;
        public string Path;
        public string Type;
        public byte[] Body;
        public int TimeoutSeconds;
    }

    sealed class StudioAnswer
    {
        // 0 when there is none. Problem then says why.
        public int Status;
        public string Type;
        public string Problem;
        public byte[] Body = new byte[0];

        public static StudioAnswer Failed(string problem)
        {
            return new StudioAnswer { Problem = problem };
        }
    }

    // How this computer is doing.
    sealed class Report
    {
        public string Studio;
        public ICollection<string> Busy;
        // Null when it was told a moment ago.
        public Dictionary<string, object> Computer;
        public List<Dictionary<string, object>> Folders;
        // Null while VoiceStudio is not being installed.
        public Dictionary<string, object> Install;
    }

    sealed class Orders
    {
        public List<StudioTask> Tasks = new List<StudioTask>();
        public string Command;
        public int WaitSeconds;
        public bool IsIdle;
        public int IdleSeconds;
        public long Wake;
        public string NewestVersion;
    }

    // The website no longer knows this computer.
    sealed class NotLinkedException : Exception
    {
    }

    sealed class LinkRefusedException : Exception
    {
        // "wrong-code", "too-many", "full" or "no-website".
        public readonly string Problem;

        public LinkRefusedException(string problem) : base(problem)
        {
            Problem = problem;
        }
    }

    // Everything the helper says to the website. It always asks; nothing can reach it from outside.
    sealed class Website
    {
        // Vercel takes no more than 4.5 MB.
        const int MaxAnswerBytes = 4400 * 1024;
        static readonly TimeSpan AskTimeout = TimeSpan.FromSeconds(30);
        static readonly TimeSpan SendTimeout = TimeSpan.FromMinutes(5);

        static readonly HttpClient Client = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false })
        {
            Timeout = Timeout.InfiniteTimeSpan
        };

        readonly string site;
        readonly string token;

        public Website(string site, string token)
        {
            this.site = site;
            this.token = token;
        }

        // "clone-your-voice.vercel.app/login" -> "https://clone-your-voice.vercel.app". Null when it
        // is not an address. Without https only on this computer and in the home network.
        public static string ReadAddress(string typed)
        {
            string text = typed.Trim();
            if (text.IndexOf("://", StringComparison.Ordinal) < 0) text = (IsNearby(text.Split('/', ':')[0]) ? "http://" : "https://") + text;
            Uri address;
            if (!Uri.TryCreate(text, UriKind.Absolute, out address) || address.Host.Length == 0) return null;
            bool isAllowed = address.Scheme == "https" || (address.Scheme == "http" && IsNearby(address.Host));
            return isAllowed ? address.GetLeftPart(UriPartial.Authority) : null;
        }

        static bool IsNearby(string host)
        {
            if (host == "localhost" || host.EndsWith(".localhost", StringComparison.Ordinal)) return true;
            IPAddress address;
            if (!IPAddress.TryParse(host, out address)) return false;
            byte[] part = address.GetAddressBytes();
            if (part.Length != 4) return IPAddress.IsLoopback(address);
            return part[0] == 127 || part[0] == 10 || (part[0] == 192 && part[1] == 168) || (part[0] == 172 && part[1] >= 16 && part[1] < 32);
        }

        public static async Task<string> LinkAsync(string site, string code, string name)
        {
            Dictionary<string, object> body = new Dictionary<string, object>();
            body["code"] = code;
            body["name"] = name;
            using (HttpRequestMessage request = new HttpRequestMessage(HttpMethod.Post, site + "/api/helper/link"))
            using (CancellationTokenSource timeout = new CancellationTokenSource(AskTimeout))
            {
                request.Content = JsonBody(body);
                using (HttpResponseMessage response = await Client.SendAsync(request, timeout.Token).ConfigureAwait(false))
                {
                    Dictionary<string, object> answer;
                    try
                    {
                        answer = Json.ReadObject(await response.Content.ReadAsStringAsync().ConfigureAwait(false));
                    }
                    catch (Exception)
                    {
                        throw new LinkRefusedException("no-website");
                    }
                    string token = Json.Text(answer, "token");
                    if (token == null) throw new LinkRefusedException(Json.Text(answer, "problem") ?? "no-website");
                    return token;
                }
            }
        }

        // Null when the website does not know this computer.
        public async Task<long?> ReadWakeAsync(CancellationToken stop)
        {
            string[] ids = token.Split('.');
            // Without the token: the website's cache only answers a question that has none.
            using (HttpRequestMessage request = new HttpRequestMessage(HttpMethod.Get, site + "/api/helper/wake/" + ids[0] + "/" + ids[1]))
            {
                Dictionary<string, object> answer = await ReadAsync(request, AskTimeout, stop).ConfigureAwait(false);
                long wake = Json.Number(answer, "wake", -1);
                return wake < 0 ? (long?)null : wake;
            }
        }

        public async Task<Orders> AskForWorkAsync(Report report, CancellationToken stop)
        {
            Dictionary<string, object> body = new Dictionary<string, object>();
            body["studio"] = report.Studio;
            body["busy"] = report.Busy;
            body["computer"] = report.Computer;
            body["folders"] = report.Folders;
            body["install"] = report.Install;
            body["version"] = App.Version.ToString();
            using (HttpRequestMessage request = Signed(HttpMethod.Post, "/api/helper/next"))
            {
                request.Content = JsonBody(body);
                Dictionary<string, object> answer = await ReadAsync(request, AskTimeout, stop).ConfigureAwait(false);
                Orders orders = new Orders
                {
                    Command = Json.Text(answer, "command"),
                    WaitSeconds = (int)Json.Number(answer, "waitSeconds", 5),
                    IsIdle = Json.Flag(answer, "isIdle"),
                    IdleSeconds = (int)Json.Number(answer, "idleSeconds", 30),
                    Wake = Json.Number(answer, "wake", 0),
                    NewestVersion = Json.Text(answer, "newestVersion")
                };
                foreach (object item in (object[])answer["tasks"])
                {
                    Dictionary<string, object> task = (Dictionary<string, object>)item;
                    string content = Json.Text(task, "body");
                    orders.Tasks.Add(new StudioTask
                    {
                        Id = Json.Text(task, "id"),
                        Method = Json.Text(task, "method"),
                        Path = Json.Text(task, "path"),
                        Type = Json.Text(task, "type"),
                        Body = content == null ? null : Convert.FromBase64String(content),
                        TimeoutSeconds = (int)Json.Number(task, "timeoutSeconds", 60)
                    });
                }
                return orders;
            }
        }

        public async Task SendAnswerAsync(string taskId, StudioAnswer answer, CancellationToken stop)
        {
            if (answer.Body.Length > MaxAnswerBytes) answer = StudioAnswer.Failed("too-large");
            using (HttpRequestMessage request = Signed(HttpMethod.Post, "/api/helper/answer/" + taskId))
            {
                request.Headers.Add("X-Studio-Status", answer.Status.ToString());
                if (answer.Type != null) request.Headers.TryAddWithoutValidation("X-Studio-Type", answer.Type);
                if (answer.Problem != null) request.Headers.Add("X-Studio-Problem", answer.Problem);
                request.Content = new ByteArrayContent(answer.Body);
                request.Content.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
                using (await SendAsync(request, SendTimeout, stop).ConfigureAwait(false)) { }
            }
        }

        public async Task UnlinkAsync()
        {
            using (HttpRequestMessage request = Signed(HttpMethod.Post, "/api/helper/unlink"))
            using (await SendAsync(request, AskTimeout, CancellationToken.None).ConfigureAwait(false)) { }
        }

        public async Task<string> FindStudioInstallerAsync()
        {
            using (HttpRequestMessage request = Signed(HttpMethod.Get, "/api/helper/studio"))
            {
                return Json.Text(await ReadAsync(request, AskTimeout, CancellationToken.None).ConfigureAwait(false), "url");
            }
        }

        HttpRequestMessage Signed(HttpMethod method, string path)
        {
            HttpRequestMessage request = new HttpRequestMessage(method, site + path);
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            return request;
        }

        static HttpContent JsonBody(object value)
        {
            return new StringContent(Json.Write(value), Encoding.UTF8, "application/json");
        }

        static async Task<Dictionary<string, object>> ReadAsync(HttpRequestMessage request, TimeSpan timeout, CancellationToken stop)
        {
            using (HttpResponseMessage response = await SendAsync(request, timeout, stop).ConfigureAwait(false))
            {
                return Json.ReadObject(await response.Content.ReadAsStringAsync().ConfigureAwait(false));
            }
        }

        static async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, TimeSpan timeout, CancellationToken stop)
        {
            using (CancellationTokenSource limit = CancellationTokenSource.CreateLinkedTokenSource(stop))
            {
                limit.CancelAfter(timeout);
                HttpResponseMessage response;
                try
                {
                    response = await Client.SendAsync(request, limit.Token).ConfigureAwait(false);
                }
                catch (OperationCanceledException)
                {
                    stop.ThrowIfCancellationRequested();
                    throw new TimeoutException("The website did not answer");
                }
                if (response.IsSuccessStatusCode) return response;
                HttpStatusCode status = response.StatusCode;
                response.Dispose();
                if (status == HttpStatusCode.Unauthorized) throw new NotLinkedException();
                throw new HttpRequestException("The website answered " + (int)status);
            }
        }
    }
}
