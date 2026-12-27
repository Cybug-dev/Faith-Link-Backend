# FaithLink — Revised MVP Roadmap

**Document type:** Product and MVP delivery roadmap  
**Status:** Revised baseline  
**Purpose:** This document explains what FaithLink must deliver in its first complete release, what should be built first, and what is deliberately being saved for later. It is written to guide product decisions and development, regardless of the specific frameworks or service providers used.

> **Guiding principle:** Build a small, dependable product that people can genuinely use. Complete the main church, learning and quiz experience before expanding into advanced offline, live-game or desktop capabilities.

---

## 1. What FaithLink is

FaithLink is a mobile-first Christian learning and church-community platform. It helps people learn Scripture, take part in healthy activities and competitions, and stay connected to their local church.

FaithLink has three main areas:

1. **Learn:** Bible lessons, lesson series, topics, devotionals, reading plans and learning progress.
2. **Play and grow:** Practice quizzes, quiz results, activities, achievements, streaks and leaderboards. Live quizzes are a planned expansion.
3. **Connect and serve:** Church discovery, church membership, church administration, groups, events and outreach opportunities.

The Scripture translation used by the product is the **King James Version (KJV)**.

Use the product's established words consistently:

- Sign in
- Create account
- Church
- Lesson
- Quiz
- Activity
- Achievement
- Verification code

Do not casually replace these labels with different terms in the interface.

## 2. Who FaithLink serves

### Members and learners

People who create an account, join one or more churches, study lessons, take quizzes and participate in church activities.

### Church leaders and administrators

People who manage their church space, members, roles, learning material, quizzes and activities according to their permissions.

### Platform administrators

People responsible for managing FaithLink itself, including platform-wide content and safety controls. Platform administration is separate from administration of an individual church.

A person may belong to more than one church. Their role and permissions may be different in each church.

## 3. The main goal of the MVP

The first complete version must allow a real person to use FaithLink from account creation through learning and a quiz result. A church administrator must also be able to manage the minimum information and content needed for that experience.

The main user journey is:

```text
Discover FaithLink
       ↓
Create account or sign in
       ↓
Set up or update a profile
       ↓
Create a church or join an existing church
       ↓
Enter the church space
       ↓
Find and complete a Bible lesson
       ↓
Take a practice quiz
       ↓
Receive a saved result
       ↓
See learning progress and achievements
       ↓
Return later and continue
```

A church administrator must be able to manage the basic church information, members and learning content needed for this journey.

## 4. What counts as MVP success

The MVP is complete only when all of the following work together:

1. A new user can create an account and sign in securely.
2. Each authenticated person has a FaithLink profile.
3. A user can create a church or join an existing church through the supported joining process.
4. A user can belong to multiple churches.
5. Church membership and roles are checked by the backend, not only by the interface.
6. A user can view the lessons they are allowed to access.
7. A user can open, read and complete a lesson.
8. A user can view devotionals and reading plans that are published for them.
9. The user's learning and reading progress is saved and can be viewed later.
10. A user can start and complete a normal practice quiz.
11. Quiz answers and results are checked and saved correctly.
12. Users can see their own quiz history and basic progress.
13. The system can award a small set of clear achievements based on real, recorded activity.
14. Users can see a basic leaderboard based on accepted results, with suitable privacy protections.
15. A church administrator can manage the minimum church details, members, roles and content required by the MVP.
16. A user cannot view or change private information belonging to another church unless they have permission.
17. Important screens handle loading, no data, errors, retrying, missing records and access denied states.
18. The main journeys and important security rules have been tested.
19. Project documentation reflects what is actually built, not just what is planned.

A collection of attractive screens is not a completed MVP. The features must work together and store real information.

---

## 5. What is included in the MVP

### 5.1 Accounts and profiles

Users must be able to:

- Create an account and sign in.
- Complete the required verification steps.
- Sign out safely.
- View and update the profile fields that FaithLink allows them to change.
- See their church memberships.

The signed-in account determines who the user is. The application must not trust a user ID supplied by the browser or phone to decide who owns a record.

### 5.2 Churches and membership

Users must be able to:

- Find a church using the discovery method provided by the MVP.
- Create a church where permitted.
- Join an existing church using the supported joining method.
- View their church space.
- See their own membership and role.
- Leave a church where the rules allow it.

A person can belong to more than one church. A membership connects one person to one church and stores that person's role and membership status for that church.

Church creation and the creator's first administrator membership must succeed together. The system must not leave a church created without its initial administrator if the membership step fails.

### 5.3 Church roles and permissions

The starting roles are:

- **Member:** Can use the church features available to ordinary members.
- **Leader:** Has member permissions plus selected management permissions.
- **Pastor:** Has broader church leadership permissions.
- **Admin:** Can manage the church within the limits set by FaithLink.

Role names may be customized for display, but the underlying permissions must remain clear and enforced by the backend.

At minimum, permissions must cover actions such as:

- Updating church details.
- Viewing members.
- Removing members.
- Assigning roles.
- Managing lessons.
- Managing quizzes.
- Transferring primary administration.

The interface may hide actions a person cannot use, but hiding a button is not security. The backend must check permission every time a protected action is requested.

### 5.4 Learning content

The MVP must provide a working learning experience, not just lesson screens filled with sample data.

Users must be able to:

- Browse available Bible lessons.
- View lesson details and content.
- Read lesson sections in the correct order.
- Resume a lesson later.
- Mark or record progress.
- Complete a lesson.
- See their learning history.

The content model should support both:

- **FaithLink-wide content:** Material made available across the platform.
- **Church content:** Material managed by a particular church.

Each lesson must have a clear owner, publication status and access rule. A church must not be able to edit FaithLink-wide content unless explicitly authorized.

The MVP should provide basic online access to devotionals and reading plans as part of the learning area. Users should be able to open the content and see their progress where progress tracking applies. They must use the same clear ownership, publication and access rules as lessons. Build the essential lesson-to-quiz journey first, then complete the devotional and reading-plan views without delaying security or quiz correctness.

### 5.5 Normal practice quizzes

The first quiz system must support quizzes that a person can take individually. It is the foundation for future live games.

Users must be able to:

- Browse quizzes they are allowed to take.
- Open a quiz and see its instructions.
- Start an attempt.
- Answer questions.
- Submit or complete the attempt.
- Receive a result.
- Review their quiz history.

The system must save the quiz, question, answer and result information needed to understand how a result was produced.

Correct answers and scoring information must not be exposed before submission where doing so would make it easy to cheat.

The backend must calculate or verify the trusted result. The score sent by a phone or browser must not be accepted as proof of a user's performance.

### 5.6 Results, progress and achievements

The MVP must close the loop between learning and participation.

Users should be able to see:

- Lessons completed.
- Lessons in progress.
- Quizzes completed.
- Recent quiz results.
- Best quiz results where useful.
- Basic learning activity and progress.
- Achievements earned from recorded activity.

Keep the first set of achievements small and clear. Examples include:

- First Lesson Completed.
- First Quiz Completed.
- Perfect Quiz Score.
- Completed 5 Lessons.
- Completed 10 Quizzes.

Achievements must be awarded from trusted activity records, not from a claim made by the user's device.

Streaks can be included when their rules are clear and tested. They should not become a reason to delay the core learning and quiz journey.

### 5.7 Leaderboard

The MVP should include a simple leaderboard based on accepted quiz or activity results.

Start with a church leaderboard. Personal and platform-wide leaderboards can be considered after the basic version is reliable.

The product must define:

- Which accepted results count.
- Whether the ranking is weekly, monthly or lifetime.
- How ties are handled.
- What profile information is shown.
- What happens when a person leaves a church or closes an account.

Only show the information needed for the competition. This is especially important because FaithLink is intended to serve teenagers as well as adults.

### 5.8 Activities and events

The MVP includes a basic church activity and event experience so members can discover what their church is organizing.

At minimum, an authorized church administrator must be able to create, update and cancel an activity. Members must be able to view its details and join or leave where participation is enabled.

Advanced event management, ticketing, payments, complex attendance tracking and large event systems are not part of the MVP.

### 5.9 Church administration

The MVP needs practical administration controls, not a huge management suite.

Authorized church administrators must be able to:

- Update basic church details.
- View and manage members according to their permissions.
- Assign or change roles where permitted.
- Publish, update and unpublish church learning content.
- Manage the basic quizzes and activities included in the MVP.

The administration experience must work well on a desktop browser. It should also remain usable on a phone for essential actions.

A separate Windows, macOS or Linux desktop installer is not required to complete this MVP. The desktop-friendly web administration experience comes first.

---

## 6. What is not part of the first MVP

The following features are deliberately postponed so they do not delay the main product:

- Downloading lessons and quizzes for offline use.
- Automatic syncing of offline activity.
- Live quizzes where many participants answer at the same time.
- Local multiplayer through a Wi-Fi router or phone hotspot.
- Direct phone-to-phone connections without a router or hotspot.
- Bluetooth connections.
- Android and iOS app-store releases.
- Separate Windows, macOS and Linux application installers.
- Hosting a live game while the app is closed or in the background.
- Inter-church competitions.
- Unrestricted private messaging.
- A full social feed.
- AI Bible assistant.
- Advanced analytics and recommendation systems.
- Full video or audio streaming infrastructure.
- Payments and subscriptions.
- Microservices or complex infrastructure without a measured need.

These are not rejected ideas. They belong in later plans and should be added only when the core product is ready for them.

---

## 7. Make the MVP ready for future growth without building everything early

Some small design choices now will make later offline and mobile work easier. They do not require building the full offline system yet.

For lessons, devotionals, reading plans and quizzes:

- Give every item a stable ID that does not change when its title changes.
- Record when the content was created and last updated.
- Record whether it is published, unpublished or archived.
- Record whether it belongs to FaithLink or a particular church.
- Keep the content structure clear and consistent.
- Make it possible to tell which version of a lesson or quiz a person used.

For user progress and quiz attempts:

- Store the person who owns the record.
- Store the related lesson, quiz or question IDs.
- Record when the action happened.
- Prevent a repeated request from creating duplicate results.
- Keep completed quiz attempts as a history rather than silently overwriting them.

These foundations will help with offline downloads and later synchronization. They are not a reason to build a universal offline engine during the MVP.

---

## 8. Recommended build order

Build features in the order their dependencies require, not just in the order their screens appear in the design.

### Phase 0 — Project foundation

**Goal:** Make sure the application can be run, configured, tested and maintained reliably.

Deliver:

- A clear application structure.
- Separate development and production settings.
- Safe configuration handling.
- Consistent API success and error responses.
- Central error handling and useful logs that exclude passwords, tokens and other secrets.
- Database schema and migration process.
- Authentication and input-validation integration.
- A basic automated test structure.
- Health checks for the application and its required services.
- Project documentation.

**Complete when:** The application starts in the intended environment, connects to required services, handles invalid requests safely and reports whether it is healthy.

### Phase 1 — Identity and profiles

**Goal:** Give each signed-in person a reliable FaithLink identity.

Deliver:

- Account sign-in and account creation integration.
- Profile creation and retrieval.
- Allowed profile updates.
- Safe session handling.
- A way to handle an authenticated account that does not yet have a FaithLink profile.

**Complete when:** A person can sign in, has one application profile and can retrieve or update only their permitted profile information.

### Phase 2 — Churches and memberships

**Goal:** Make church spaces and memberships real.

Deliver:

- Church creation.
- Church details.
- Church discovery or joining by the agreed method.
- Joining and leaving.
- Membership records.
- Support for a person belonging to multiple churches.

**Complete when:** A person can create or join a church and see the correct membership information.

### Phase 3 — Church permissions and security

**Goal:** Protect every church's private information before building more church features.

For every protected request, the backend must check:

1. Is the person signed in?
2. Which person is making the request?
3. Which church does the requested information belong to?
4. Is the person a member of that church where membership is required?
5. Does their role allow the action?
6. Does the requested record actually belong to that church?

Test cases must include a person who is an administrator in one church and a member in another.

**Complete when:** A person cannot use a guessed ID, altered request or different church selection to access or change another church's private information.

### Phase 4 — Real learning content

**Goal:** Replace sample lesson experiences with real, manageable content.

Deliver:

- Lesson browsing and details.
- Lesson content and sections.
- Platform-wide and church-owned content rules.
- Publication controls.
- Lesson progress and history.
- Basic lesson authoring or administration for authorized roles.

**Complete when:** A user can open a real lesson, read it, leave and return, and see saved progress.

### Phase 5 — Normal quiz engine

**Goal:** Make individual quizzes work correctly before attempting live games.

Deliver:

- Quiz browsing and details.
- Questions and answer choices.
- Starting and completing an attempt.
- Answer storage.
- Server-checked scoring.
- Quiz history.
- Basic protection against duplicate submissions and repeated completion.

**Complete when:** A real user can complete a quiz and receive a saved, correct result that cannot be changed simply by editing a request from their device.

### Phase 6 — Results, progress and achievements

**Goal:** Show users the value of their learning and participation.

Deliver:

- Personal progress view.
- Quiz history and results.
- Lesson completion totals.
- A small, reliable set of achievements.
- Streaks only if their rules are simple and tested.

**Complete when:** Results and achievements are based on saved, trusted records and remain correct when a user returns.

### Phase 7 — Basic leaderboard

**Goal:** Add healthy competition using accepted results.

Deliver:

- Church leaderboard.
- Clear ranking period and tie rules.
- Limited profile information.
- Protection against unverified or duplicate scores.

**Complete when:** The displayed ranking can be reproduced from accepted results and does not expose unnecessary personal information.

### Phase 8 — Basic activities and events

**Goal:** Allow churches to organize and share simple activities.

Deliver:

- Activity and event creation.
- Activity details and status.
- Member discovery and participation.
- Basic join and leave behavior.

**Complete when:** An authorized administrator can manage an activity and a member can view and participate according to its rules.

### Phase 9 — Full journey testing and release preparation

**Goal:** Make the connected product dependable as a whole.

Test the complete journey:

```text
Create account / sign in
        ↓
Profile available
        ↓
Create or join church
        ↓
Enter church space
        ↓
Open and complete lesson
        ↓
Track learning progress
        ↓
Take and complete quiz
        ↓
Receive saved result
        ↓
Achievement and leaderboard update
        ↓
Discover or join an activity
        ↓
Return later and continue
```

**Complete when:** The journey works in an environment close to production and the security, data, error and recovery checks below have passed.

---

## 9. Security, privacy and safety rules

FaithLink is intended for church communities and teenagers, so safe defaults matter.

- Enforce account, church and role permissions on the backend.
- Never trust a role, church ID, user ID or score just because the device sends it.
- Do not expose quiz answers before the appropriate point in the quiz.
- Keep profile information limited to what each feature needs.
- Make church membership visibility intentional.
- Do not introduce unrestricted private messaging as part of the MVP.
- Provide a way to report or moderate user-generated material before those features become widely available.
- Keep passwords, session tokens and private information out of logs.
- Use safe error messages that do not reveal internal database or server details.
- Apply reasonable limits to sensitive actions such as sign-in, verification and repeated quiz submissions.

Security and user safety take priority over convenience.

---

## 10. Reliability and user experience

Every important screen and action should handle:

- Loading.
- Success.
- No available content.
- Failure.
- Retry.
- Not signed in.
- Not allowed.
- Record not found.
- Duplicate or conflicting action.

The app should remain usable on mobile screens and on slower connections. Avoid unnecessary large downloads and repeated requests.

A feature is not finished just because its main success path works. Important failure and recovery paths must also work.

---

## 11. Stable product areas

FaithLink's main product areas are:

```text
FaithLink
│
├── Accounts and profiles
│   ├── Account identity
│   ├── Sign-in session
│   └── Profile
│
├── Churches
│   ├── Church details
│   ├── Membership
│   ├── Roles and permissions
│   └── Church settings
│
├── Learning
│   ├── Lessons
│   ├── Devotionals
│   ├── Reading plans
│   └── Learning progress
│
├── Quizzes
│   ├── Quizzes and questions
│   ├── Attempts and answers
│   └── Results
│
├── Growth and competition
│   ├── Achievements
│   ├── Streaks
│   └── Leaderboards
│
└── Activities
    ├── Activities and events
    └── Participation
```

These product areas should remain understandable even if the underlying technology changes.

## 12. Main information relationships

The database can be organized in different ways, but the product must preserve these relationships:

- One person has one FaithLink profile.
- One person can have memberships in multiple churches.
- Each membership connects one person to one church and has a role for that church.
- Lessons, quizzes and activities have a clear owner or scope.
- Lesson progress belongs to a person and a lesson.
- A quiz attempt belongs to a person and a quiz.
- Answers belong to a quiz attempt and its questions.
- Achievements belong to a person and are based on recorded actions.
- Activity participation connects a person to an activity.

Every shared record must have clear answers to these questions:

- Who owns it?
- Who can see it?
- Who can create it?
- Who can change it?
- Who can remove or archive it?

Decide these rules before implementing a feature.

---

## 13. API and backend expectations

The exact route names can evolve, but the backend must provide operations for:

- The signed-in person's profile and memberships.
- Church creation, details, joining, leaving and member management.
- Lesson browsing, lesson details and progress.
- Quiz browsing, quiz attempts, answers, completion and history.
- Personal progress, achievements and statistics.
- Leaderboards.
- Activities and participation.

Every protected request must follow the same basic order:

```text
Receive request
      ↓
Check who is signed in
      ↓
Check and validate the information sent
      ↓
Find the church or record involved
      ↓
Check ownership and permission
      ↓
Apply FaithLink's rules
      ↓
Save the change safely
      ↓
Return a safe response
```

Use database transactions when several changes must succeed or fail together. Prevent retries from creating duplicate memberships, answers, results or achievements.

---

## 14. Current project state: verify before acting

The project information supplied for this revision described the following state:

- Authentication is connected through the current authentication provider.
- Basic profile and some church API functionality are connected.
- Parts of the church interface still use sample information.
- Onboarding, Home and Bible Lessons were described as using sample data.
- Quizzes, live games, groups, events, activities, progress, leaderboards and settings were described as not yet implemented.

This is a reference snapshot, not proof of the repository's current state.

Before beginning work, the development agent must inspect the actual repository, database schema, API routes and project notes. Update the status of each feature based on what is present and working. Do not rebuild a working feature merely because an older document says it is incomplete. Do not treat a designed screen as a completed feature.

---

## 15. How to decide whether a feature is complete

A feature is complete only when:

- Its intended behavior works.
- Access and ownership rules work.
- Input is checked.
- Saved information remains correct.
- Important repeat and failure cases are handled.
- Tests or documented checks pass.
- The interface shows useful loading, empty, success and error states.
- The documentation describes the actual result.

A successful API response by itself is not enough.

## 16. Definition of a verified MVP

The MVP can be called **implemented** when all required MVP features have been built and connected.

It can be called **verified** only after:

- The full user journey has been tested.
- Church access boundaries have been tested.
- Role permissions have been tested.
- Invalid and repeated requests have been tested.
- Quiz scoring and result storage have been checked.
- Important simultaneous or repeated actions have been checked.
- Failure and retry behavior has been tested.
- Account and database dependencies have been checked.
- The documentation matches the implementation.

---

## 17. What comes after the MVP

The next major product plan is **FaithLink — Offline-First, Mobile and Local Multiplayer Plan**.

That follow-on plan covers:

1. Android and iOS application packaging.
2. Downloading lessons, devotionals, reading plans and selected practice quizzes.
3. Saving progress and quiz attempts without internet.
4. Uploading saved activity when a connection returns.
5. Online live quizzes for people connecting over the internet.
6. Local live quizzes over the same Wi-Fi network or phone hotspot, without requiring internet.
7. A later desktop application where it provides real value to administrators or game hosts.

Bluetooth and direct device-to-device connections without a shared Wi-Fi network are not part of the current plan.

---

## 18. Change management for this roadmap

This roadmap is a stable guide, not an unchangeable contract.

Change it when:

- Product needs change.
- A security issue requires a different approach.
- Testing reveals that a planned step will not work reliably.
- A feature is deliberately moved earlier or later.
- Real user feedback shows that the main journey needs to change.

When changing the plan:

1. Update this roadmap.
2. Record the reason in the project's decision log.
3. Update the next-task list.
4. Update the affected feature documentation.
5. Keep a record of important previous decisions.

## 19. Handoff instructions for development agents

An AI or human developer should use the project documents as follows:

- **This document:** What the MVP must deliver and the order it should be built.
- **Project context:** What the repository currently contains.
- **Architecture notes:** How the current application is organized.
- **Decision log:** Why important choices were made.
- **Next tasks:** What should be worked on next.
- **Feature notes:** The detailed state and requirements of individual features.
- **Offline-first plan:** How the later mobile, download, synchronization and local multiplayer expansion should work.

The roadmap describes the target product. It is not proof that a feature has already been implemented.

## 20. Final principle

FaithLink should become a dependable product in steps:

```text
Secure accounts
      ↓
Real churches and memberships
      ↓
Reliable roles and permissions
      ↓
Real Bible learning
      ↓
Reliable quizzes and results
      ↓
Progress, achievements and leaderboards
      ↓
Basic church activities
      ↓
A tested MVP
      ↓
Offline access and mobile applications
      ↓
Online and local multiplayer
      ↓
Measured expansion
```

**Build the useful product first. Add the advanced capabilities when the product and its users are ready for them.**
