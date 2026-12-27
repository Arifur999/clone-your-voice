namespace VoiceTtsHelper
{
    // Every text on the screen, in English and in Bangla.
    sealed class Texts
    {
        readonly bool isBangla;

        public Texts(bool isBangla)
        {
            this.isBangla = isBangla;
        }

        string Pick(string english, string bangla)
        {
            return isBangla ? bangla : english;
        }

        public string OtherLanguage { get { return Pick("বাংলা", "English"); } }

        // ---- Linking
        public string LinkTitle { get { return Pick("Link this computer", "এই কম্পিউটার যুক্ত করুন"); } }
        public string LinkHint
        {
            get
            {
                return Pick(
                    "On the website, open the page On your computer and press Show my code. Then type the code here.",
                    "ওয়েবসাইটে ‘নিজের কম্পিউটার’ পেজ খুলে ‘আমার কোড দেখান’ চাপুন। তারপর কোডটি এখানে লিখুন।");
            }
        }
        public string Code { get { return Pick("Code", "কোড"); } }
        public string Site { get { return Pick("Website", "ওয়েবসাইট"); } }
        public string Link { get { return Pick("Link", "যুক্ত করুন"); } }
        public string Linking { get { return Pick("Linking...", "যুক্ত হচ্ছে..."); } }
        public string NoCode { get { return Pick("Type the code first.", "আগে কোডটি লিখুন।"); } }
        public string NoSite { get { return Pick("This is not the address of a website.", "এটি কোনো ওয়েবসাইটের ঠিকানা নয়।"); } }
        public string NoInternet { get { return Pick("The website cannot be reached. Check the internet and try again.", "ওয়েবসাইটে পৌঁছানো যাচ্ছে না। ইন্টারনেট দেখে আবার চেষ্টা করুন।"); } }
        public string WasUnlinked { get { return Pick("The website no longer knows this computer. Link it again.", "ওয়েবসাইট এই কম্পিউটার আর চেনে না। আবার যুক্ত করুন।"); } }

        public string Refusal(string problem)
        {
            switch (problem)
            {
                case "wrong-code": return Pick("This code is wrong or too old. Get a new one on the website.", "কোডটি ভুল, অথবা সময় শেষ। ওয়েবসাইট থেকে নতুন কোড নিন।");
                case "too-many": return Pick("Too many tries. Wait 10 minutes.", "অনেকবার চেষ্টা হয়েছে। 10 মিনিট অপেক্ষা করুন।");
                case "no-internet": return NoInternet;
                case "full": return Pick("This website already has as many computers as it can take.", "এই ওয়েবসাইটে আর কম্পিউটার যুক্ত করার জায়গা নেই।");
                default: return Pick("There is no Voice TTS website at this address.", "এই ঠিকানায় Voice TTS ওয়েবসাইট নেই।");
            }
        }

        // ---- Linked
        public string Connecting { get { return Pick("Connecting to the website...", "ওয়েবসাইটে যুক্ত হচ্ছে..."); } }
        public string Connected { get { return Pick("Connected to the website", "ওয়েবসাইটের সাথে যুক্ত"); } }
        public string NotConnected { get { return Pick("The website cannot be reached", "ওয়েবসাইটে পৌঁছানো যাচ্ছে না"); } }
        public string TriesAgain { get { return Pick("Check the internet. It keeps trying by itself.", "ইন্টারনেট দেখুন। এটি নিজেই আবার চেষ্টা করছে।"); } }
        public string Working { get { return Pick("Working for the website now", "এখন ওয়েবসাইটের কাজ করছে"); } }
        public string Waiting { get { return Pick("Ready. Write your text on the website.", "তৈরি। ওয়েবসাইটে লেখা দিন।"); } }

        public string Studio(string power)
        {
            switch (power)
            {
                case Power.On: return Pick("On", "চালু আছে");
                case Power.Starting: return Pick("Starting. The first time it may take many minutes.", "চালু হচ্ছে। প্রথমবার অনেক মিনিট লাগতে পারে।");
                case Power.Setup: return Pick("Almost done. Press “Install local runtime” in its window once.", "প্রায় শেষ। তার উইন্ডোতে একবার “Install local runtime” চাপুন।");
                case Power.Off: return Pick("Off. It starts by itself when you need it.", "বন্ধ। কাজের সময় নিজেই চালু হবে।");
                case Power.Missing: return Pick("Not installed yet. This free program makes the voices.", "এখনো বসানো হয়নি। এই ফ্রি প্রোগ্রামটিই কথা বানায়।");
                case Power.Broken: return Pick("It did not start. Open it to see what it says.", "চালু হয়নি। খুলে দেখুন কী লেখা আছে।");
                default: return Pick("Checking...", "দেখা হচ্ছে...");
            }
        }

        public string DownloadStudio { get { return Pick("Download and install", "ডাউনলোড করে বসান"); } }
        public string OpenStudio { get { return Pick("Open", "খুলুন"); } }
        public string Installing { get { return Pick("Installing. This takes a minute or two.", "বসানো হচ্ছে। এক-দুই মিনিট লাগবে।"); } }
        public string StudioFailed { get { return Pick("It could not be installed. Check the internet and try again.", "বসানো যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।"); } }

        public string Downloading(int percent)
        {
            return Pick("Downloading, " + percent + "%", "ডাউনলোড হচ্ছে, " + percent + "%");
        }

        public string StartWithWindows { get { return Pick("Start with Windows", "Windows চালু হলে এটিও চালু হবে"); } }
        public string OpenSite { get { return Pick("Open in the browser", "ব্রাউজারে খুলুন"); } }
        public string OpenPanel { get { return Pick("Open the panel", "প্যানেল খুলুন"); } }
        public string ThisComputer { get { return Pick("This computer", "এই কম্পিউটার"); } }
        public string PanelLost { get { return Pick("Check the internet and try again.", "ইন্টারনেট দেখে আবার চেষ্টা করুন।"); } }
        public string TryAgain { get { return Pick("Try again", "আবার চেষ্টা করুন"); } }
        public string Unlink { get { return Pick("Unlink", "আলাদা করুন"); } }
        public string AskUnlink { get { return Pick("Unlink this computer from the website? Nothing on the computer is deleted.", "ওয়েবসাইট থেকে এই কম্পিউটার আলাদা করবেন? কম্পিউটারের কিছু মুছবে না।"); } }
        public string CloseHint { get { return Pick("You can close this window. It keeps working next to the clock.", "এই উইন্ডো বন্ধ করতে পারেন। এটি ঘড়ির পাশে থেকে কাজ চালিয়ে যাবে।"); } }
        public string GetNewVersion { get { return Pick("There is a newer version. Download it", "নতুন ভার্সন এসেছে। ডাউনলোড করুন"); } }

        // ---- Shared folders
        public string FilesTitle { get { return Pick("Files for the website", "ওয়েবসাইটের জন্য ফাইল"); } }
        public string FilesHint
        {
            get
            {
                return Pick(
                    "Choose a folder, and you can use the sound and video in it from the website. It sees nothing else, and cannot change or delete anything.",
                    "একটি ফোল্ডার বেছে দিন, তাহলে তার অডিও ও ভিডিও ওয়েবসাইট থেকে ব্যবহার করতে পারবেন। ওয়েবসাইট আর কিছু দেখে না, কিছু বদলাতে বা মুছতেও পারে না।");
            }
        }
        public string ChooseFolder { get { return Pick("Choose a folder", "ফোল্ডার বেছে দিন"); } }
        public string RemoveFolder { get { return Pick("Remove", "সরান"); } }
        public string TooMuch { get { return Pick("That is too much to share. Choose a smaller folder, for example one with your recordings.", "এটি অনেক বেশি। ছোট একটি ফোল্ডার বেছে নিন, যেমন যেখানে আপনার রেকর্ডিং আছে।"); } }

        // ---- Next to the clock, and installing
        public string Open { get { return Pick("Open", "খুলুন"); } }
        public string Quit { get { return Pick("Quit", "বন্ধ করুন"); } }
        public string StillHere { get { return Pick("It keeps working here. Click to open it.", "এটি এখান থেকে কাজ চালিয়ে যাচ্ছে। খুলতে ক্লিক করুন।"); } }
        public string NotInstalled { get { return Pick("Voice TTS could not be installed.", "Voice TTS বসানো যায়নি।"); } }
        public string AskUninstall { get { return Pick("Remove Voice TTS? VoiceStudio and your voices stay on the computer.", "Voice TTS মুছবেন? VoiceStudio আর আপনার ভয়েসগুলো কম্পিউটারে থাকবে।"); } }
    }
}
