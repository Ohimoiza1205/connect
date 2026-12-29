import { WHO_WE_ARE, type LegalDoc } from "./types";

export const privacyPolicy: LegalDoc = {
  slug: "privacy",
  title: "Privacy Policy",
  summary: "What we collect, why, how long we keep it, and your rights.",
  version: "0.25 (draft)",
  reacceptFrom: "0.24",
  changes: [
    "We count visits to the public pages and the sign-in screens with Vercel Web Analytics, without cookies and without names. Pages of the app are never counted.",
    "Connect has a new web address. What you open and send there passes through Vercel, a company in the United States, on its way to our server. Video, sound and live drawing do not.",
    "We now keep a record of each call for 12 months: when it began and ended, how many people were in it and how good the connections were. Our staff see its host, times and numbers. They never see its title, who else was in it, or anything that was said or shown.",
    "A teacher or host can keep a lesson: the whiteboard as it was drawn, with their own voice. Everyone in the call is told. Your voice is kept only if you are 18 or over and allow it, and you can remove it at any time. Only the people of that lesson can open it, for up to 12 months.",
    "You can choose to be alerted on a device when someone calls you and Connect is closed. The alert travels through the company that makes your browser (Google, Apple, Mozilla or Microsoft). It is off until you turn it on.",
    "Meetings can now keep notes: the host's plan, what people wrote and to-dos. They are kept for 12 months and only people who belong to the meeting can read them.",
    "Schoolwork saves itself as you write. Your teacher sees it only once you turn it in.",
    "Search looks through your own things. What you search for is not kept.",
  ],
  effective: null,
  updated: "2026-12-29",
  reviewed: false,
  sections: [
    {
      id: "short-version",
      heading: "The short version",
      blocks: [
        {
          list: [
            "We collect only what a feature needs to work.",
            "We never sell personal data and never show ads.",
            "Staff never look at your meetings, recordings, messages, whiteboards or classwork.",
            "You can see, download, correct and delete your data.",
            "We never train AI models on your content unless you separately opt in.",
          ],
        },
      ],
    },
    { id: "who", heading: "Who we are", blocks: [WHO_WE_ARE] },
    {
      id: "website",
      heading: "What this website collects today",
      blocks: [
        "Connect is not open to the public yet, so we hold no personal data from members of the public.",
        "Reading this website sets no cookies and shows no ads. Its fonts are served from our own server. If a page of it fails in your browser, your browser sends us the short problem report described in the next section.",
        "At our main address we count visits to the public pages and the sign-in screens with Vercel Web Analytics. For each visit Vercel records the page, the website you came from, the time, your rough location (country, region and city), and the kind of device, browser and system. It uses no cookies. To count a visitor once, it makes a code from the request, which it says it discards after 24 hours. We see totals only. We never send the rest of an address, such as a meeting code, and we do not count any page of the app. If your browser asks not to be tracked (Global Privacy Control or Do Not Track), nothing is counted.",
        "The camera and sound check uses your camera and microphone only after you press Start. The picture and sound stay on that page, and are never sent to us or saved.",
        "When the website is hosted publicly, the hosting provider will keep standard technical logs (such as the address of the device that made a request and the time). We will shorten or scramble those addresses where the full address is not needed, and keep security logs for no more than 12 months.",
      ],
    },
    {
      id: "app",
      heading: "What the app collects",
      blocks: [
        "When you have an account, Connect collects the following, only for the purposes shown. We ask for your birth month and year, not the full date.",
        {
          list: [
            "Account details: your name, email address, birth month and year (to apply the age rules), time zone, language, and a profile picture if you add one (18 and over). Used to run your account.",
            "Profile pictures: we keep one small copy without the place and time a camera adds. Signed-in people who share a class, a conversation, a call, a meeting or a whiteboard with you see it. Guests do not. It is deleted as soon as you remove it. Staff can see it when they open your account, and can remove it.",
            "Sign-in and security information: which account you use if you sign in with Google (we keep no access to it), sessions, browser and device type, IP address, and sign-in codes (stored scrambled). Security logs keep only a shortened IP address. Used to keep your account safe.",
            "For users aged 12: a parent or guardian's email address, their decision, the policy versions they agreed to and when they last opened the parent page. Used only to ask for and record their permission, and to let them take it back. Links and visits to the parent page are kept, scrambled, for 30 minutes.",
            "If we invite you to try Connect: your email address, when we added it and when we wrote to you, until you have finished making your account and for 60 days at most.",
            "Records of which policy versions you accepted and when. Kept because the law requires it.",
            "Meeting details: title, times, repeat and security settings, who hosted, who was invited (email addresses), who joined or waited in the lobby (including the name a guest types) and whether the host let them in, who is a co-host, which breakout room each person is in while rooms are open, and what the host lets participants do (chat, unmute, video, screen sharing). A passcode, if the host sets one, is stored scrambled. Used to run meetings, send invitations and calendar updates, and show your history.",
            "Meeting audio, video and screen shares: passed through our media servers in real time and not stored, unless someone records the meeting or keeps the lesson. Both are always visible to everyone in the meeting. Background blur, backgrounds and noise reduction are applied on your own device.",
            "In-meeting chat and raised hands: sent only to the people in the call and not saved after it ends.",
            "Polls and questions in calls: what the host asks, what people answer, questions people ask and how many want them answered. They are kept with the meeting. In a poll without names, we keep your answer without your name, with a code made from your account so that it counts once.",
            "Booking pages: if you make one, the hours and days you are free and its name. People with your link who may contact you see your name and the free times, never what else is in your calendar. When you book a time with someone, we keep who booked it and what you wrote about it.",
            "Meeting notes: the plan the host writes, notes and to-dos that people with an account add in or after a meeting, who wrote them and whether a to-do is done. The host and the people who were invited, belong to the class or were there can read them; guests cannot. A host can give a to-do only to someone they could also write to on Connect, and that person can say no to it. We also keep which days you were in a meeting, without times, because you can read the notes of those days.",
            "Screen sharing and drawings on a shared screen: sent only to the people in the call while you share, and never recorded or saved.",
            "Whiteboards: what you and others draw, write or import (PDFs and images are turned into pictures in your browser), the board's name, its sharing setting, who opened a shared board and earlier versions. While you draw, the names of people on the board and where their pointer is are shown to the others on it. A meeting's board belongs to the host. If you choose to keep the drawing you made on our home page, it is sent to us and saved as a whiteboard only when you press Save in your account.",
            "Classes: the class name, section and description, who teaches and who is enrolled, join requests, invitations (the invited email address until it is accepted or expires), announcements, comments, links, whiteboards and files that teachers add. Teachers can see and download on which days each member was in the class meeting, without times. Class members see each other's names; teachers also see members' email addresses. Uploaded files are checked for type and size and kept until a teacher removes them or the class is deleted.",
            "Assignments: what teachers set, the work students hand in (answers, files, links and whiteboards), when it was turned in and whether it was late, grades and feedback, also earlier ones that were returned, and private comments. Quizzes keep each answer and its points, grading tables keep the level given for each line, and teachers can keep comments they use often. Only the student and the class's teachers see a student's work, grades and private comments, and a student sees a grade only after the teacher returns it. Teachers can download the class's grades as a spreadsheet.",
            "Direct messages: the messages, voice messages, reactions and files you send and receive, when they were sent and when each person last read the conversation. Only the two people in a conversation see it. Deleting a message removes its text, sound, file and reactions. A message you set to be sent later is seen only by you until then. You can message people who share a class with you; adults can also message other adults by email address. Anyone under 18 can be messaged only by people from their classes.",
            "Records of calls: for each call when it began and ended, its kind, its host and how it ended; for each person when they came and left, the kind of device, the browser's name and main version, how long connecting took, and how often and for how long their connection was bad; and once a minute how many people, cameras, microphones and shared screens were on, and whether the whiteboard or a recording was. Never what was said, shown or written. Used to find and repair faults, to plan how many calls our servers can carry, and to see in numbers how Connect is used and whether people come back.",
            "Calls: who called whom, when, and whether the call was answered, declined or missed.",
            "Call alerts, only on devices where an adult turns them on: an address that your browser gives us for that device, and keys to write to it. When someone calls you, we send an alert with the caller's name through the push service of your browser's maker (Google, Apple, Mozilla or Microsoft). The alert is encrypted, so that company learns that your device was sent something and when, but not what it says or who called. The address is removed when you turn alerts off, sign out or are signed out.",
            "Blocks and reports: who you blocked and the name they had then. If you report someone, we keep your reason, your note, where you met and, only if you choose, the last 30 messages they sent you (a message they deleted shows only that it was deleted), so the Connect team can review them. Without an account, we keep the name you typed when you joined. If a teacher removes you from a class, we keep that and when, until a teacher lets you back in. If you leave a class yourself, we keep that for 90 days, so you can still report someone from it.",
            "Notifications: what each notification says, when it was sent and whether you opened it, and your email choices for each kind. Notifications are deleted after 90 days.",
            "Calendar: your calendar shows meetings and due work from your account. If you turn on a calendar address, we store a scrambled copy of its secret. Anyone you give the address to can see the titles and times of your meetings and due work.",
            "Recordings: a host or co-host can record a meeting on their own computer. The recording and any transcript are saved on that computer, not on Connect. We keep only who recorded, in which meeting, and when it started and stopped, so everyone can be told. Everyone in the meeting, and everyone who joins, is told while recording is on. Live captions are made on each speaker's own device and sent only to the people in the call; Connect stores them only as the words of a lesson replay, described next.",
            "Lesson replays: a host or co-host who is 18 or over can keep a lesson on Connect. We then store everything drawn on the meeting's whiteboard while it is on, by anyone, with the time of each change, where the person who keeps it looked and pointed on the board, and that person's voice. The voice of anyone else is stored only if they are 18 or over, have an account and press Keep my voice. If they use captions, their words are stored as text too. Video, shared screens and chat are not. Everyone in the meeting, and everyone who joins, is told. Only the class, or the people who were in that call while it was kept, can open it. We store who that was. Marks you make in a lesson are seen only by you. The teacher can delete a lesson or stop sharing it, and you can remove your voice in Settings at any time.",
            "Messages, whiteboards, classes, materials, assignments, submissions, grades and files that you and others create.",
            "That an email was sent to you (what kind and when, not the email itself): 7 days. Email waiting to be sent is stored encrypted and removed once it is sent.",
            "Support requests, feedback and abuse reports you send us. With feedback we also get the kind of page you were on, your browser's name and main version and, if you are signed in, which account it came from, so we can answer you by email.",
            "Delivery status of the emails we send you, such as sign-in codes.",
            "Problem reports: if a page, call or whiteboard fails in your browser, your browser tells us which kind of page it was, the type of error, where in our code it happened, and your browser's name and main version. We do not store your name, your account, the page's full address or anything you wrote. To limit repeated reports we keep your network address in scrambled form for a few hours. Used to find and repair faults.",
            "Totals about how the service is used, such as the number of meetings per day, without tracking individuals across the web.",
          ],
        },
      ],
    },
    {
      id: "why",
      heading: "Why we may use it (legal bases)",
      blocks: [
        "Where data protection laws such as the GDPR apply, we rely on: providing the service you asked for (contract); keeping the service safe and working (legitimate interests); meeting legal duties such as keeping consent records (legal obligation); and your consent where we ask for it.",
      ],
    },
    {
      id: "never",
      heading: "What we will never do",
      blocks: [
        {
          list: [
            "Sell or rent personal data.",
            "Use your content for advertising.",
            "Train AI models on your content without separate, explicit opt-in consent.",
            "Let staff browse private content. Our admin tools show only operational information such as account status and service health.",
          ],
        },
      ],
    },
    {
      id: "sharing",
      heading: "Who we share it with",
      blocks: [
        "We will use a small number of service providers (sub-processors) to run the app. While Connect is tested by invitation they are: Vercel (United States), which passes pages, messages, files and sign-in codes between you and our server, keeps technical logs of requests and counts visits to the public pages; LiveKit (United States), which carries the video and sound of meetings; and Google (United States), which sends our emails. The full list for the public service, with what each one does and where it is based, will be published here before Connect opens to the public, and kept up to date.",
        "If you turn on call alerts, the company that makes your browser (Google, Apple, Mozilla or Microsoft) delivers them, possibly from another country. Which company it is depends on the browser you choose.",
        "We will share data with authorities only when the law requires it, and will tell you when we are allowed to.",
        "Inside a meeting or class, other participants see what you share with them, such as your name, video and messages.",
        "Connect staff: a small team can see account details (name, email, account status, sign-up date, signed-in devices, time zone, whether you are under 18, recent account events, policy versions accepted, and the kind and time of the last emails to you and whether they were accepted) to run the service and help you. Each person gets only the access their job needs, and every time staff open an account, the list of people, the reports, the feedback, the live calls or the history of calls it is recorded. While a call is on, they can also see its host, its kind, the end of its code, how many people and rooms it has, when it started and whether it is being recorded, and they can end it in an emergency. They cannot see its title, watch it or listen to it. After a call they can see the same, and when it began and ended, how many people and guests came and when each came and left (as numbers, without names), with which kind of device and browser, how the connections were, and which features were used. They cannot see who the other people were. Staff who choose to can get an email when someone new signs up, with that person's name and email address only. When staff pause your account or mark it for deletion, we email you. Staff never see your meetings, recordings, messages, whiteboards, files or classwork. The one exception is a report you send: staff who handle reports see what you chose to include in it.",
      ],
    },
    {
      id: "retention",
      heading: "How long we keep it",
      blocks: [
        {
          list: [
            "Account details: while your account is open. After you ask to delete your account there is a 30-day grace period in which you can change your mind by signing in; then the account and what belongs only to it are erased. Classes you own pass to a co-teacher if there is one. What you made for a class stays with the class: assignments, materials and their files and whiteboards pass to its owner, so that students keep their work and grades. Accounts of 12-year-olds whose parent or guardian never approves them are erased after 30 days, or up to 45 days when a new request is still open. If a parent says no, the account is erased at once; if they take their permission back later, it is closed at once and erased after 7 days.",
            "Sessions: up to 90 days. Security logs: up to 12 months.",
            "Meeting details: 12 months after the meeting was last changed or used.",
            "Records of calls: 12 months. How each minute of a call was: 90 days. When an account is deleted, its records of calls stay as numbers that no longer belong to anyone.",
            "Meeting notes, plans and to-dos: 12 months after the day they belong to, or until the writer or the host deletes them. The days you were in a meeting: 12 months.",
            "Meeting audio and video: not stored by Connect. Recordings are kept by the person who made them, on their own computer. The record of who recorded and when: kept with the meeting details.",
            "Lesson replays: 12 months after the lesson, or until a teacher, the host or the person who kept it deletes them, or that person's account is deleted.",
            "Messages, boards, classes and files: until you or the class owner delete them. For each whiteboard we keep up to 30 automatic versions, close together for the last hours and further apart before that, and the newest versions people saved: up to 50 of the owner's and 50 of others, as far as they fit.",
            "Counts of problem reports: 30 days.",
            "Notifications: 90 days. Reminder records: 30 days.",
            "Support requests, feedback and abuse reports: 24 months. A report stays for that time even if the account it is about, or the account that sent it, is deleted; it is then no longer connected to that account.",
            "Records of the policies you accepted: while your account exists, plus any period the law requires.",
          ],
        },
      ],
    },
    {
      id: "rights",
      heading: "Your rights",
      blocks: [
        "Depending on where you live, you can ask to see, download, correct or delete your data, to restrict or object to some uses, and to withdraw consent. In Settings, Privacy and data, you can download a copy of your data (a ZIP file with your information, files and whiteboards) and delete your account; you can correct your details in Settings, Profile. For anything else, contact us. You can also complain to your local data protection authority.",
        "We will answer requests within 30 days.",
      ],
    },
    {
      id: "children",
      heading: "Children",
      blocks: [
        "You must be at least 12 to use Connect. People aged 12 can join only with a parent or guardian who approves the account. Until the child turns 13, that parent can open the parent page with a link we email them. It shows the child's name and email address, whether the account is on, and the names of their classes and teachers, and they can take their permission back there. It does not show messages, calls, meetings, grades, contacts, blocks or reports. The child can see in Settings what the parent sees and when they last looked. If the page puts a child at risk, our staff can close it. People under 18 get more private settings by default. We do not knowingly collect data from children under 12, and we delete it if we learn we have.",
        "Before Connect is used by schools, we will add the agreements and protections schools need.",
      ],
    },
    {
      id: "security",
      heading: "How we protect it",
      blocks: [
        "Our Security page lists the measures in place today and those planned. No system is perfectly secure. If we learn of a breach affecting your data, we will tell you and the authorities as the law requires.",
      ],
    },
    {
      id: "transfers",
      heading: "International transfers",
      blocks: [
        "Our providers may store data in other countries. Where the law requires it, we will use recognised safeguards (such as standard contractual clauses) and list them here once providers are chosen.",
      ],
    },
    {
      id: "changes",
      heading: "Changes to this policy",
      blocks: [
        "We will post every version here with its date. For important changes we will tell you by email and in the app before they take effect.",
      ],
    },
    {
      id: "contact",
      heading: "Contact",
      blocks: ["For privacy questions or requests, use the address on our Contact page."],
    },
  ],
};
