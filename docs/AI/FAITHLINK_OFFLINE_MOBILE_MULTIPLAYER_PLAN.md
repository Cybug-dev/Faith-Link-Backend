# FaithLink — Offline-First, Mobile and Local Multiplayer Plan

**Document type:** Follow-on product and technical delivery plan  
**Status:** Proposed plan after the core MVP  
**Purpose:** This document explains how FaithLink should grow from its working MVP into mobile applications that can store selected content offline, keep user progress safe when internet is unavailable, and support live Bible quizzes over the internet or a local Wi-Fi network.

**Companion document:** `FAITHLINK_MVP_ROADMAP.md` defines the core product and the first complete release. This document starts from that foundation. It does not replace the MVP roadmap.

> **Main goal:** A weak or missing internet connection should not stop someone from reading downloaded FaithLink content, continuing supported learning activities, or taking part in a local church quiz when the devices can connect to the same Wi-Fi network.

---

## 1. Why this upgrade is needed

FaithLink is intended for people and churches that may have unreliable internet access. This is especially important during youth meetings, Bible study groups, retreats, camps and church gatherings.

The upgrade has four goals:

1. **Mobile access:** Make FaithLink installable on Android and iPhone, with mobile as the first application priority.
2. **Offline learning:** Let users download selected learning material and use it without an internet connection.
3. **Safe saving and syncing:** Save supported progress and quiz activity on the device, then upload it when the internet connection returns.
4. **Live games in more places:** Support live quizzes over the internet when people are in different locations, and over local Wi-Fi when a group is together but has no internet.

The desktop experience is also important for church administrators. The first step is a strong desktop-friendly administration website. A separate Windows, macOS or Linux application can follow when it provides a clear benefit.

## 2. Decisions for this plan

The following decisions are the proposed starting point:

| Area | Decision |
|---|---|
| Mobile priority | Android and iOS first |
| Main application | Continue using the existing React and Tailwind application |
| Mobile packaging | Use Capacitor to package the application for Android and iOS |
| Offline content | Start with lessons, devotionals, reading plans and selected practice quizzes |
| Local data | Start by testing Dexie.js and IndexedDB on real devices; use a native database if testing shows the browser storage is not dependable enough for important records |
| Cloud database | Keep the existing PostgreSQL and Prisma backend |
| Cloud synchronization | Save changes locally first, then upload them when the connection is available |
| Online live games | Use FaithLink's online service when players are in different locations or the host chooses online play |
| Local live games | Use the same Wi-Fi network or a phone hotspot; internet access is not required for the local game itself |
| Local game joining | QR code first, with a short room code or manual connection details as a backup |
| Bluetooth | Not included in this plan |
| Direct Wi-Fi connection without a router or hotspot | Not included in the first version |
| Automatic discovery of nearby games | Optional later improvement; QR joining comes first |
| Desktop | Build and maintain the desktop-friendly web administration experience first; consider Tauri packaging later |

These are product decisions, not assumptions that a particular plugin or native networking method has already been proven. The first implementation step must test the difficult parts on real Android and iPhone devices.

---

## 3. Understand the two kinds of connection

FaithLink should support two different ways of running live games. They solve different problems.

### 3.1 Online connection — players can be in different places

This is the normal internet-based option.

```text
Player A phone ───────┐
Player B phone ───────┼── Internet ── FaithLink game service
Player C computer ───┘
```

The host and participants connect to FaithLink's online service. They can be in different churches or different locations, as long as they have a working internet connection.

This mode is appropriate for:

- Online youth competitions.
- People joining from home.
- Different churches taking part in the same game.
- Games where the host and players are not connected to the same local Wi-Fi network.

A weak internet connection can still interrupt this mode. The system should support reconnecting, but it cannot make an internet-only game work when there is no route to the online service.

### 3.2 Local connection — everyone is together on the same Wi-Fi network

This is the offline local-game option.

```text
                Church Wi-Fi router
                 (no internet needed)
                         │
        ┌────────────────┼────────────────┐
        │                │                │
   Leader phone     Android phone     iPhone
    hosts game       joins game       joins game
```

The devices connect to the same local Wi-Fi network. That network can be:

- A church Wi-Fi router, even when its internet connection is down.
- A phone hotspot, if that hotspot allows connected devices to communicate with the host.

The devices communicate directly across that local network instead of sending every game message through FaithLink's internet servers.

**Important:** Being connected to the same Wi-Fi name does not always mean devices can talk to each other. Some routers, guest networks and hotspots block communication between connected devices. This is often called device isolation or client isolation. FaithLink must detect connection failures, explain what to check and be tested on the types of networks churches actually use.

### 3.3 What makes two phones able to connect?

For the first local-game version, the requirements are:

1. All devices are connected to the same local Wi-Fi network or hotspot.
2. One device is hosting the game and accepting connections.
3. The other devices know the host's local network address and the game's connection details.
4. The network and operating system allow the connection.
5. The participants have permission to join that game.

An iPhone and an Android phone can communicate because both support ordinary network communication over Wi-Fi. They do not need the same brand, operating system or phone model.

“Phone-to-phone” in this plan means **phones communicating over a shared local Wi-Fi network**. It does not mean Bluetooth pairing or a special cable connection.

### 3.4 What if there is no router or hotspot?

The first version will not attempt to connect nearby phones directly without a shared Wi-Fi network. That requires a different set of platform-specific connection methods and is not needed to deliver the first useful offline group experience.

If there is no router and no device can provide a usable hotspot, participants can still use downloaded lessons and supported offline activities individually, but they cannot join the same local live game through this plan.

---

## 4. Offline learning: what users should be able to do

The first offline release should focus on learning content and personal progress. It should not attempt to make every part of FaithLink work without internet.

### 4.1 Content users can download

Start with:

- Bible lessons and their complete text or sections.
- Devotionals.
- Reading plans and their daily or scheduled text.
- Selected practice quiz packs.

Do not include large video or audio downloads in the first version. They create extra storage, download, licensing and playback work. Add them only when there is a clear product need.

### 4.2 What users can do offline

After downloading content while online, a signed-in user should be able to:

- Open and read the downloaded lessons.
- Read downloaded devotionals.
- Continue a downloaded reading plan.
- Open and complete a downloaded practice quiz.
- Save lesson progress.
- Save supported reading-plan progress.
- Save completed practice quiz attempts.
- See which content is available offline and which still needs to be downloaded.

Users should be told clearly when content is not downloaded and cannot be opened without internet.

### 4.3 What remains online initially

The first offline release does not need to support:

- Creating an account.
- Resetting a password or completing email verification.
- Discovering or joining a church.
- Changing church roles or permissions.
- Editing or publishing church content.
- Managing members.
- Creating or managing events.
- Global or church-wide live leaderboards.
- Platform administration.

These functions can continue to require an internet connection until a later plan explicitly adds offline behavior.

### 4.4 Download and content update behavior

Each downloadable item should have:

- A stable ID.
- A content version or update number.
- A last-updated date.
- Its owner or scope (FaithLink-wide or a particular church).
- Its publication status.
- The information needed to determine whether the signed-in user may access it.

FaithLink should show whether an item is downloaded and whether a newer version is available. Downloading an update must not erase the user's saved progress.

If church-only content is downloaded, the app must check access again when it reconnects. If the user has lost permission or the content has been withdrawn, FaithLink must follow a defined rule for removing or disabling that local copy. Decide the allowed offline access period before release; do not leave private church content available indefinitely by accident.

---

## 5. Saving activity and syncing it later

### 5.1 The basic idea

When someone completes a supported action offline, the app saves it on the device immediately. The app does not wait for the internet before showing the user's progress.

When the device can reach FaithLink's backend again, the app sends the saved actions to the server. The server checks them, saves accepted changes and tells the app what happened.

```text
User completes a lesson or practice quiz
                 ↓
Save the activity on the device
                 ↓
Show the updated progress locally
                 ↓
Is FaithLink's server reachable?
          ┌──────┴──────┐
         No             Yes
         ↓               ↓
Keep it waiting      Send saved activity
         │               ↓
         │          Server checks it
         │               ↓
         └───────  Server confirms result
                         ↓
                 Mark it as synchronized
```

The app must not mark an activity as synchronized just because it attempted to send it. It should wait for confirmation from the backend.

### 5.2 What needs to be saved locally

Start with these records:

- Downloaded learning content.
- Download information and content versions.
- Lesson progress.
- Reading-plan progress.
- Completed offline practice quiz attempts.
- A queue of changes waiting to be uploaded.

The queue is sometimes called an **outbox**. In plain English, it is a list of saved actions that FaithLink still needs to send to the server.

Each queued action should contain:

- A unique ID created on the device.
- The signed-in account it belongs to.
- The type of action, such as lesson progress or quiz attempt.
- The information needed to apply the action.
- The time the action happened.
- Its upload status.

The unique ID allows the backend to recognize a retry and avoid saving the same action twice.

### 5.3 When syncing should happen

Try to send pending actions when:

- The app starts or returns to the foreground.
- The device reports that a network connection is available.
- The user opens a screen that needs current account data.
- The user chooses a retry or sync action.
- A suitable periodic check runs while the app is active.

A device reporting that it has Wi-Fi or mobile data does not prove that FaithLink's server is reachable. The app must handle timeouts and failed requests safely.

Do not depend on the operating system allowing the app to run continuously in the background. Mobile operating systems may pause or stop background work to save battery.

### 5.4 How repeated uploads are handled

Networks fail. A request may reach the server even when the app never receives the reply. The app may therefore need to send the same action again.

The backend must recognize the action's unique ID and apply it no more than once. This is often called **idempotency**. In plain English, sending the same saved action again must not create a second quiz result, duplicate achievement or repeated progress update.

Use safe database transactions when an action affects several records.

### 5.5 Rules for combining local and online progress

Use simple, predictable rules:

- **Lesson completion:** Keep the highest valid completion reached. A valid completed state must not be changed back to incomplete by an older update.
- **Reading plans:** Keep completed reading items and merge them without creating duplicates.
- **Quiz attempts:** Keep each attempt as a separate history record. Do not overwrite one attempt with another.
- **Duplicate uploads:** Recognize the unique action ID and do not apply it twice.
- **Rejected updates:** Tell the user that an action could not be accepted and provide a useful next step. Do not silently discard it.
- **Different accounts:** Keep each account's local data separate. Signing out must not expose one person's pending activity to the next person using the device.

The exact merge rule for every new offline feature must be decided before it is added.

### 5.6 Account and device rules

For the first version:

- A user should sign in while online before relying on offline account-linked activity.
- The app may allow that already signed-in user to reopen a local session while offline, subject to a defined session and security policy.
- Creating an account, changing a password and verifying an email remain online actions.
- Signing out should explain what happens to downloaded content and any unsynchronized activity.
- Do not delete unsynchronized activity without warning and a deliberate user action.
- The backend remains the main long-term record of account activity.

### 5.7 Important limitation of offline quizzes

A practice quiz that works without internet needs enough information on the device to check the answers. A determined user may be able to inspect data stored on their own device.

Therefore:

- Offline quizzes should initially be treated as **practice**, not as secure competitive assessments.
- Offline results may be displayed and saved locally.
- Do not automatically award global leaderboard positions, official competition points or valuable rewards from an unverified offline score.
- When the attempt is uploaded, the backend should check the answers against the correct version of the quiz wherever possible.
- Decide separately which offline results can count toward achievements or rankings.

The product must not promise the same anti-cheating protection for an offline practice quiz as it provides for a quiz scored by the online server.

---

## 6. Local live quizzes over Wi-Fi

### 6.1 The intended experience

A youth leader should be able to host a quiz during a church gathering even if the church has no internet connection.

The experience should be:

1. The leader opens FaithLink and chooses **Host Local Quiz**.
2. The leader selects a quiz that is already available on the hosting device.
3. FaithLink starts a local game room.
4. FaithLink shows a QR code and a short room code.
5. Participants connect to the same church Wi-Fi or leader's hotspot.
6. Participants scan the QR code or enter the room code in FaithLink.
7. The leader sees who has joined and starts the quiz.
8. FaithLink sends questions to participants and receives their answers.
9. The host updates the room scoreboard as the game progresses.
10. Each participant's result is saved on their device for later handling.

### 6.2 Mixed iPhone and Android groups

The game must not require everyone to use the same kind of phone.

The intended combinations are:

| Device hosting the game | Devices joining | Required support test |
|---|---|---|
| Android | Android | Yes |
| Android | iPhone | Yes |
| iPhone | Android | Yes |
| iPhone | iPhone | Yes |

All of these use the same local Wi-Fi networking approach. The game protocol and question format must be the same for every participant.

The combinations above are required test cases, not a claim that hosting on every phone model has already been proven. The first engineering milestone must confirm which supported operating-system versions and devices can reliably host and join.

### 6.3 Host and participant roles

Use one host and multiple participants for the first version.

- **Host:** Creates the room, controls the start and end of the game, releases questions, tracks answers and manages the room scoreboard.
- **Participant:** Joins the room, receives questions, submits answers and sees the result information allowed by the host.

This is a simple host-and-participants arrangement. It avoids every phone having to coordinate directly with every other phone.

The common game rules should be separate from the way devices communicate. That allows the same game behavior to work over the internet or the local network.

### 6.4 How participants find the host

Use the following order:

1. **QR code:** The host displays a QR code containing the local connection details and a short-lived invitation to that specific room.
2. **Room code:** A participant can type a short code if the camera cannot scan the QR code.
3. **Manual details for support:** A troubleshooting view can show the host's local address and connection status when needed.
4. **Automatic room discovery:** Consider this later, after QR joining works reliably.

The QR code should not contain a user's password, long-term login token or other sensitive account credential. Use a short-lived room invitation that only grants access to that game.

Do not assume a QR code can install FaithLink. Participants need a supported way to open the installed app and join the room. Provide clear instructions if the app is not installed.

### 6.5 What happens on the local network

The host device starts a small service that listens for connections on the local network. Participants connect to the host's local address using the game's connection method.

The host address is assigned by the local network. It must be discovered at runtime; it must never be hard-coded to an example address.

A normal web page can open a network connection as a participant, but a phone acting as the host needs additional native functionality to accept incoming connections. The React interface alone should not be assumed to provide a reliable local server on both iOS and Android.

The likely implementation needs a small native networking component for each mobile platform, connected to the shared React application through a clearly defined platform layer. The exact libraries and server approach must be chosen after the device-hosting prototype succeeds.

### 6.6 Keep the host in the foreground

For the first version, the leader must keep FaithLink open while hosting the game.

The app should:

- Clearly show that a local game is running.
- Keep the screen awake where the platform permits and the user agrees.
- Warn the host before leaving the game.
- Save the game state regularly on the host device.
- Show a clear connection warning if the host loses the local network.

Do not promise that a phone can host a game while the app is closed or freely running in the background. Mobile operating systems limit background activity, and each platform must be tested.

### 6.7 Reconnecting during a game

The first version should support a participant reconnecting to the same room after a short connection interruption, where the room is still active.

The host should retain the current question, game phase and accepted answers on the device while the game is active.

If the host closes the app, loses power or leaves the network, the first version does not need to transfer the host role automatically to another participant. It should explain that the game has stopped and preserve as much locally saved information as is safely available.

Automatic host transfer and recovery across a different device can be considered later.

### 6.8 Local game results and fairness

The local host controls the game while there is no connection to FaithLink's backend. This is necessary for the game to continue offline, but it means the result cannot be treated as fully verified by the central service at that moment.

For the first version:

- The local scoreboard is valid for the current room experience.
- Each participant saves their own attempt and answer record locally.
- The host can also save a room record for recovery and later review.
- After internet returns, the backend checks uploaded answers against the saved quiz version and its scoring rules where possible.
- Offline local results remain pending or provisional until the backend accepts them.
- Do not automatically use unverified local scores for global rankings or official rewards.

The product should define what happens if participant records and the host's room record disagree. Do not silently choose whichever score is higher.

---

## 7. Online live quizzes over the internet

Online games and local games should use the same game rules and event names where practical, but different ways of carrying the messages.

Online mode is for people who may be in different locations. FaithLink's online service controls the game session and receives player answers.

A future online game should support:

- A host creating a game room.
- Participants joining with a room code or invitation.
- The host starting and ending the game.
- Questions being released in order.
- Answer submissions.
- A live scoreboard.
- Reconnection after temporary network interruptions.
- Final results saved to the user's account.

The online backend must remain responsible for official scoring. A phone or browser must not be able to award itself a trusted result by submitting a score value.

Do not make local and online play switch automatically in the middle of a game in the first release. Let the host choose the connection mode before the game starts. A future version may explore moving a game between local and online connections, but that requires careful handling of game state and duplicate submissions.

---

## 8. How mobile packaging should work

### 8.1 Android and iOS first

Use the current React and Tailwind application as the main interface. Use Capacitor to package it as Android and iOS applications and to connect the interface to phone capabilities when required.

The mobile application should reuse the same product rules, screens and backend rather than becoming a separate application with different behavior.

Create a small platform layer so the interface can ask for a capability such as camera access, local networking or file storage without spreading platform-specific code throughout the application.

### 8.2 Test native capabilities early

The following need real-device testing:

- Camera permission and QR scanning.
- Local network access permission.
- Connecting to a host on the local network.
- Accepting incoming connections when the phone is hosting.
- Keeping a local game active while the app is open.
- Local data storage and recovery after app restarts.
- Storage limits and behavior when the device is low on space.
- App updates when downloaded content is older.

Do not rely on a desktop browser or simulator alone to prove local networking works on a real phone.

### 8.3 Desktop administration

The desktop-friendly web dashboard should remain the first administration target. Administrators should be able to use it from Windows, macOS or Linux through a supported desktop browser.

After the mobile and web experiences are dependable, evaluate a Tauri desktop application if it provides a real benefit, such as easier installation, local device access or a desktop-hosted local quiz room.

Do not maintain a separate desktop codebase unless there is a clear product requirement that the shared application cannot meet.

---

## 9. Local data storage: what to choose

The original proposal suggests Dexie.js, which is a convenient way for a React application to use browser-based local storage called IndexedDB.

This is a reasonable starting point for downloaded content and local records, but important pending activity must survive app restarts and device conditions reliably.

Use this decision process:

1. Build a small test using Dexie.js and IndexedDB inside the actual Capacitor iOS and Android applications.
2. Test saving and reading data after app restarts, device restarts, app upgrades and low-storage situations.
3. Test the maximum realistic size of the planned lesson and quiz downloads.
4. Test that pending quiz attempts and progress records are not silently lost.
5. If the results are reliable enough, keep Dexie.js to avoid extra complexity.
6. If the results are not reliable enough for important user activity, use a native SQLite-based local database through a maintained Capacitor integration.

Do not introduce two competing databases without a clear reason. Pick one main local data store and document how the app protects and backs it up where possible.

The online PostgreSQL database remains the main long-term record. The device stores downloaded copies and changes waiting to be uploaded.

---

## 10. Security, privacy and teen safety

The offline and local multiplayer features must keep the same care for user information as the online product.

### Offline information

- Keep each user's local records separate.
- Do not expose one person's pending activity to another person using the same device.
- Avoid storing passwords or long-term session credentials in downloadable content records.
- Make sign-out behavior clear.
- Recheck access to church-only downloads after reconnecting.
- Provide a way to remove downloaded content.
- Do not collect or broadcast unnecessary personal information in a local room.

### Local game rooms

- Use a short-lived room invitation or token.
- Do not put account passwords or long-term login tokens in a QR code.
- Allow the host to see and manage who has joined.
- Provide a host-controlled way to remove a participant from a room.
- Limit the participant information shown on the scoreboard.
- Do not expose private church data to someone just because they are on the same Wi-Fi network.
- Treat the local network as a place where other devices may be untrusted.

### Online backend

- Check the signed-in user's identity and permissions.
- Validate quiz, room and participant IDs.
- Check that the quiz is published and available to the user.
- Prevent a repeated request from creating duplicate answers, results or rewards.
- Keep official scoring and leaderboard rules on the backend.

---

## 11. Network and platform restrictions to plan for

Local Wi-Fi networking is possible across iPhone and Android, but each operating system has privacy and security rules that the implementation must follow.

### Apple devices

Apple requires apps that access the local network to explain why they need access. The operating system may show a permission request to the user. Apps using Bonjour service discovery must also declare the relevant service types. The exact networking path should be tested on a physical iPhone.

Official Apple guidance:

- [Understanding local network privacy](https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy)
- [Local Network usage description](https://developer.apple.com/documentation/BundleResources/Information-Property-List/NSLocalNetworkUsageDescription)
- [Apple Network framework](https://developer.apple.com/documentation/network)

### Android devices

Android's local-network access rules are changing to give users more control over apps that scan for or connect to nearby devices on a local network. The app must follow the permission requirements for the Android versions and target SDK versions it supports.

Official Android guidance:

- [Android local network permission](https://developer.android.com/privacy-and-security/local-network-permission)

### Practical effect

The app must:

- Explain why local network access is needed.
- Request permissions at the right time, when the user starts or joins a local game.
- Handle a user declining permission.
- Explain how to enable the permission later.
- Avoid assuming that every router or hotspot permits device-to-device communication.
- Test on real devices and real networks, not only simulators.

These requirements are one reason the first technical milestone must be a small networking prototype rather than a full multiplayer implementation.

---

## 12. Recommended development order

Do not start every part of this upgrade at once. Deliver each stage and test it before adding the next.

### Stage 0 — Confirm the current MVP and test the difficult assumptions

**Goal:** Make sure the core learning and quiz features exist and identify any mobile networking or storage risks early.

Tasks:

- Review the live repository and current project documents.
- Confirm that lessons, normal quizzes, results and progress are real backend-connected features.
- Decide which content can be downloaded and who can access it.
- Build a small local networking test on real Android and iPhone devices.
- Test both Android-host and iPhone-host scenarios.
- Test a church Wi-Fi network and a phone hotspot.
- Test local storage reliability with Dexie.js inside Capacitor.
- Record the supported operating-system versions and device limitations.

**Complete when:** The team knows which device combinations and network arrangements can work reliably, and has chosen the local storage approach based on tests.

### Stage 1 — Package the mobile application

**Goal:** Get the existing FaithLink application running as installable Android and iOS apps without changing its core behavior.

Tasks:

- Add Capacitor to the existing application.
- Build the Android and iOS app shells.
- Connect the app to the existing backend.
- Add platform handling for camera, local storage and permissions where required.
- Test sign-in, church screens, lessons and normal quizzes on physical devices.

**Complete when:** The same main FaithLink experience works on supported Android and iPhone devices and the web application still works.

### Stage 2 — Download and read content offline

**Goal:** Make selected learning material available without internet.

Tasks:

- Create a download list for lessons, devotionals, reading plans and selected practice quizzes.
- Store each downloaded item with its content version and access information.
- Show download status and available updates.
- Open downloaded material in airplane mode or with the internet connection disabled.
- Update or remove local copies safely without deleting user progress.

**Complete when:** A user can download supported material online, reopen it without internet and clearly see what is or is not available offline.

### Stage 3 — Save offline progress and synchronize it

**Goal:** Make supported user activity safe when the connection disappears.

Tasks:

- Save lesson and reading-plan progress locally.
- Save completed offline practice quiz attempts locally.
- Add a queue of actions waiting for upload.
- Add unique action IDs so retries cannot create duplicates.
- Upload pending actions when FaithLink's server is reachable.
- Handle conflicts, rejected changes and failed uploads.
- Show whether activity is waiting, synchronized or needs attention.

**Complete when:** A user can complete supported work offline, close and reopen the app, reconnect and see the accepted activity on their account without duplicates.

### Stage 4 — Build the shared live quiz system and online mode

**Goal:** Make live games work through FaithLink's online service before adding local networking complexity.

Tasks:

- Define the shared live-game rules and messages.
- Create and join online game rooms.
- Release questions in order.
- Receive and validate answers.
- Show a live scoreboard.
- Reconnect after temporary connection loss.
- Save official results through the backend.

**Complete when:** People in different locations can play the same live quiz and the backend controls the official game result.

### Stage 5 — Add local Wi-Fi multiplayer

**Goal:** Reuse the same live-game rules when the group is together on a local network without internet.

Tasks:

- Implement the local host service in the native mobile layer.
- Implement participant connections from Android and iOS.
- Add the host's local address and room invitation flow.
- Add QR joining and a short room code.
- Add host lobby, participant list and game controls.
- Send questions and receive answers over the local network.
- Save game and participant records locally.
- Handle participant reconnection and basic host interruption.
- Mark local results as pending or provisional until checked by the backend.

**Complete when:** Mixed Android and iPhone groups can complete a local quiz on supported routers or hotspots without internet, and the limitations are clearly explained.

### Stage 6 — Improve discovery and desktop support

**Goal:** Improve the experience after the basic offline and local systems have proved reliable.

Possible tasks:

- Add automatic nearby-room discovery if it provides a clear benefit.
- Improve network troubleshooting and host recovery.
- Add a Tauri desktop application if administrators or game hosts need native desktop capabilities.
- Consider additional offline features only when their rules and value are clear.

**Complete when:** Each added capability solves a demonstrated user need and does not make the core application less reliable.

---

## 13. Live-game message and state design

The specific code can change, but the host and participants need to agree on a small set of game messages.

Example message types:

| Message | Purpose |
|---|---|
| `JOIN_REQUEST` | A participant asks to enter the room |
| `JOIN_APPROVED` | The host accepts the participant |
| `ROOM_STATE` | Sends the current room and game state |
| `QUIZ_START` | The host starts the quiz |
| `QUESTION` | Sends the current question and allowed answer choices |
| `ANSWER_SUBMITTED` | A participant sends an answer |
| `ANSWER_RECEIVED` | Confirms that the host received the answer |
| `QUESTION_RESULT` | Sends the permitted answer or explanation after the question closes |
| `SCOREBOARD` | Sends the current room rankings |
| `QUIZ_COMPLETE` | Announces that the game has ended |
| `ROOM_CLOSED` | Announces that the room is no longer available |
| `RECONNECT` | Allows a participant to request the current room state again |

Every message should include enough information to identify the room, game, question and message order. The system should reject messages that belong to an old room or an earlier game state.

The local transport and online transport should carry the same agreed message types where possible. This avoids maintaining two completely different quiz engines.

---

## 14. Testing plan

### 14.1 Offline content tests

Test that:

- A lesson can be downloaded and opened without internet.
- A devotional can be downloaded and opened without internet.
- A reading plan can be continued offline.
- A downloaded practice quiz can be completed offline.
- Content updates do not erase saved progress.
- Unpublished or access-restricted content is handled correctly after reconnection.
- Downloaded content can be removed without losing unrelated user data.

### 14.2 Synchronization tests

Test that:

- Progress is saved before an upload is attempted.
- Closing and reopening the app does not silently lose pending actions.
- A failed upload is retried safely.
- A repeated upload does not create duplicate results.
- Older progress does not undo newer completed progress.
- Different accounts on the same phone cannot see each other's pending records.
- Rejected activity is visible to the user and is not silently discarded.

### 14.3 Local multiplayer tests

Test at least:

- Android host with Android participants.
- Android host with iPhone participants.
- iPhone host with Android participants.
- iPhone host with iPhone participants.
- Church Wi-Fi with internet available.
- Church Wi-Fi with internet disconnected.
- Phone hotspot with mixed devices.
- A network that blocks communication between devices.
- Local network permission allowed and denied.
- A participant briefly disconnecting and reconnecting.
- The host screen locking or the app being backgrounded.
- The host leaving the network or closing the app.
- Two rooms running at the same time, if this is a supported use case.

Test with physical devices. Simulators alone are not enough to prove local network behavior.

### 14.4 Performance tests

Before release, decide the expected maximum number of participants for a local room and an online room. Test at that size and under realistic church Wi-Fi conditions. Do not advertise a participant limit until it has been tested.

---

## 15. Features deliberately postponed

Do not add these to the first version of this plan:

- Bluetooth multiplayer.
- Direct device-to-device connection without a shared Wi-Fi network or hotspot.
- Automatic switching between local and online game modes during an active game.
- Automatic transfer of a live game from one host device to another.
- Hosting while the app is closed or running freely in the background.
- Making every FaithLink feature available offline.
- Offline account creation, password reset or church administration.
- Offline management of church members and roles.
- Secure competitive quiz scoring that claims to be tamper-proof while every device is offline.
- Large video and audio downloads.
- Complex automatic nearby-room discovery before QR joining works.
- A separate desktop application before the desktop web dashboard is useful and stable.

These can be reconsidered after testing, user feedback and a clear product reason.

---

## 16. Release acceptance checklist

### Mobile application

- [ ] Android app installs and opens on supported devices.
- [ ] iOS app installs and opens on supported devices.
- [ ] Existing web application continues to work.
- [ ] Sign-in and normal online journeys work on both platforms.
- [ ] Required permissions are explained and handled correctly.

### Offline learning

- [ ] Users can download the supported content types.
- [ ] Downloaded material opens without internet.
- [ ] Downloaded content versions can be checked and updated.
- [ ] Church-only content access is handled safely.

### Offline activity and synchronization

- [ ] Supported activity is saved locally before upload.
- [ ] Pending activity survives an app restart.
- [ ] Upload retries do not create duplicates.
- [ ] The user can see whether an action is pending, synchronized or needs attention.
- [ ] Offline quiz results are clearly distinguished from verified online results.

### Local multiplayer

- [ ] Participants can join through a QR code or room code.
- [ ] Mixed Android and iPhone participation works on supported devices.
- [ ] The game works on a supported local network without internet.
- [ ] The app explains permission and network failures.
- [ ] Participants can reconnect where the room is still active.
- [ ] Local results are stored and later handled according to the verification rules.

### Security and documentation

- [ ] Room invitations are short-lived and do not expose account credentials.
- [ ] Local rooms expose only the information needed for the game.
- [ ] Official scores are not awarded from unverified client claims.
- [ ] Supported devices, OS versions and network limitations are documented.
- [ ] Project context, architecture notes, decisions and next tasks match the implementation.

---

## 17. Technical reference links

These official platform documents should be checked during implementation because mobile operating-system requirements can change:

- Apple: [Understanding local network privacy](https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy)
- Apple: [Local Network usage description](https://developer.apple.com/documentation/BundleResources/Information-Property-List/NSLocalNetworkUsageDescription)
- Apple: [Network framework](https://developer.apple.com/documentation/network)
- Apple: [Choosing the right networking API](https://developer.apple.com/documentation/technotes/tn3151-choosing-the-right-networking-api)
- Android: [Local network permission](https://developer.android.com/privacy-and-security/local-network-permission)
- Capacitor: [Official documentation](https://capacitorjs.com/docs)
- Tauri: [Official documentation](https://v2.tauri.app/)

The platform documentation explains available capabilities and permissions. It does not prove that FaithLink's exact host-and-participant design works on every phone or router. That must be established through the device and network tests in this plan.

---

## 18. Final direction

FaithLink should grow in this order:

```text
Complete the core MVP
          ↓
Package the mobile application
          ↓
Download lessons and learning material
          ↓
Save activity offline
          ↓
Synchronize safely when internet returns
          ↓
Build the shared live quiz system
          ↓
Support online games across locations
          ↓
Support local games over Wi-Fi and hotspots
          ↓
Improve desktop administration and add desktop packaging when useful
```

**Offline learning and local multiplayer are separate capabilities.** First make sure users can continue learning and keep their progress without internet. Then make sure a group can play together over a local network without internet.

The goal is not to add every possible connection method. The goal is to make FaithLink dependable in the real places where churches and youth groups use it.
