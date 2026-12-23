# Claude Village: a Palm Pre that shows what Claude is up to

I had an old Palm Pre Plus and a question: could it sit on my desk and show me what Claude Code is doing? Now it does. The phone runs a tiny pixel village, and every Claude agent on my Mac is a little character living in it. They walk to the library to read, the workshop to edit, and the forge to run commands. When one of them needs me, it stops, waves, and puts a big **?** over its head. If it only needs permission, I can tap OK right on the phone.

**Website and playable demo:** [jeaimehpc.com/claude-palmpre-gadget](http://jeaimehpc.com/claude-palmpre-gadget/)

<p align="center">
  <img src="docs/images/village.gif" alt="Animated: agents walking around the village, helpers heading out to work, and one asking a question" width="320">
  &nbsp;
  <img src="docs/images/photo-village.jpg" alt="Photo of the Palm Pre Plus running the village" width="300">
</p>

<sub>Left: the demo, with made-up project names. Right: the real phone, photographed with a webcam. The screen was dimmed for the photo.</sub>

## Who lives here

![The cast: four sessions in different scarves, an explorer, a planner, a web researcher, a general helper, and Claude Duet](docs/images/cast.png)

| Character | Who it is |
|---|---|
| Orange, with a colored scarf | A Claude Code session. Each one gets a house with its project name on it |
| Small, brown hat | An Explore helper |
| Small, blue beret | A Plan helper |
| Small, purple headset | A web research helper |
| Small, yellow hard hat | Any other helper |
| Purple and teal | Claude Duet. It has a house, but no live status yet ([why](#what-about-claude-duet)) |

## What they're doing

| You see | It means |
|---|---|
| Library | Reading or searching files |
| Teal workshop with the pencil | Editing files, or planning |
| Forge | Running commands or using other tools |
| Tower | On the web |
| Out front of its own house with dots | Thinking, or leading a team of helpers |
| Waving with **?** and an orange frame | It has a question for you |
| Waving with **!** | It needs your permission |
| Confetti | Done |
| Napping by the campfire | Resting. It dozes off 5 minutes after finishing |
| Dizzy with an **x** | It hit an error |
| Dark screen, "Lost your Mac" | The phone can't reach the Mac, so it won't show you old news |

Swipe to see the other side of the village. Tap a character for its details, or tap a house to go inside.

| The village | Inside a house | Asking permission | Mac offline |
|---|---|---|---|
| ![The village with a sign on each house](docs/images/phone-village.png) | ![A room with the project's goal, status and four helpers](docs/images/phone-house.png) | ![A permission request with No and OK buttons](docs/images/phone-approve.png) | ![The village gone dark](docs/images/phone-offline.png) |

<sub>All four are exact screenshots saved by the Pre itself. The first three show the demo.</sub>

## Go inside

Tap a house and you're in the room. The board on the wall has the project's **goal** (your last real request) and its **status**. Its helpers are all there, even the ones out working in the village. Tap one to find out what it was sent to do. Tap the doormat to leave.

## The neighbors

Claude isn't the only one who works here. These can move in too, each with its own character and helpers:

| Agent | Character | What to know |
|---|---|---|
| **OpenCode** | A little terminal with an antenna | Shows which model it's using. Mine runs Qwen4 on a computer at home, so its house says "at home." |
| **Codex** | A cloud with `>_` for eyes | Codex skips new hooks until you OK them. Open `codex` and type `/hooks`. |
| **Antigravity** | An astronaut who never touches the ground | It can't tell the village when it's waiting for permission. |
| **Muse Code** | A singer with a gold laurel wreath | This is Meta's coding tool, not the Muse app. Built from its docs. I haven't tried it with the real thing yet. |

```bash
node hooks/install-others.js opencode codex agy muse     # only the ones you use
node hooks/install-others.js --remove codex
```

Restart the agent after adding it. The OK button on the phone is only for Claude Code. For the others, the phone shows you're needed and you answer on the Mac.

![The four neighbors: a terminal, a cloud, a blue singer and an astronaut](docs/images/neighbors.png)

<sub>I drew these characters for this project. They aren't official mascots.</sub>

## The signs on the houses

If the project has its own icon or a website, the house gets that favicon. The Mac looks for an icon file first, then a website in `package.json`, a `CNAME` file, or the GitHub repo's homepage. No icon? It gets a drawing of what kind of project it is: a globe for websites, a robot for hardware, a snake for Python, a book for documents, and so on.

## Say OK from the phone

When Claude Code needs permission, the phone shows the request with **No** and **OK** buttons. It's off unless you ask for it:

```bash
node hooks/install.js --approve
```

A tap on that phone lets Claude do something on your Mac, so I was picky:

- You see the whole request, word for word. If it doesn't fit, there's no OK button and you answer on the Mac.
- OK takes two taps. No takes one. Neither works for the first second, so you can't hit it by accident.
- It only ever says yes to that one request. There's no "always allow."
- Requests are encrypted and answers are signed, with a key that goes to the phone over the USB cable.
- The usual question is meant to stay on the Mac too, so you can answer in either place.
- Keep the phone where you trust people. Anyone who can touch it can tap OK.
- The key also sits in a file on your Mac that programs running as you can read, so this is a convenience, not a security wall.

## How it works

```
Claude Code hooks  ->  village server on the Mac  ->  Wi-Fi  ->  app on the Pre
   (background)          (Node, no packages)       (or USB)    (JavaScript, 2010 style)
```

1. **Hooks.** Claude Code can run a command when something happens: a prompt, a tool, a question, a helper starting. Mine hand each event to the server and get out of the way.
2. **Server.** It keeps a short list of who is doing what.
3. **Phone.** The app asks for that list once a second and moves everybody around.

## What you need

- A Palm Pre Plus. Mine is the Verizon one on webOS 1.4.5.1. Other webOS phones might work, but I haven't tried any.
- A Mac with [Claude Code](https://claude.com/claude-code) and Node 18 or newer. I built it on Apple silicon.
- [webOS SDK Redux](https://github.com/webOSArchive/webOS-SDK-Redux). These folks got Palm's tools running on modern computers, and this project doesn't happen without them.
- Java, for Palm's packaging tools: `brew install openjdk`
- 2.4 GHz Wi-Fi with WPA2, or a USB cable you don't mind leaving plugged in

## Set it up

1. **Back up the phone.** Tap **USB Drive** and copy everything off first.
2. **Turn on Developer Mode.** On the home screen, type `webos20090606`. Search pops up on the first letter. That's normal, keep typing. Tap the **Developer Mode Enabler** icon, turn it on, and let the phone restart.
3. **Install the driver.** Get `novacom-installer-arm64.pkg` (or `x86_64` for Intel) from the [SDK's releases](https://github.com/webOSArchive/webOS-SDK-Redux/releases), plug in the phone, and check that `novacom -l` lists it.
4. **Point to the SDK.** Unpack the SDK source and set `PALM_SDK` to its `0.6` folder: `export PALM_SDK=~/webos-sdk/0.6`
5. **Join Wi-Fi.** If your phone's keyboard is as flaky as mine, do it from the Mac: `tools/connect-wifi.py "Your Network"`. It asks for the password in a Mac window and never prints or saves it on the Mac.
6. **Start everything:**

```bash
git clone https://github.com/jeaimehp/claude-palmpre-gadget.git
cd claude-palmpre-gadget
tools/service.sh install     # the server, now and at every login
node hooks/install.js        # adds the hooks, after backing up your Claude settings
tools/deploy.sh              # builds the app, installs it on the Pre and opens it
```

If your Mac's address changes, run `tools/deploy.sh` again. If Wi-Fi won't cooperate, run `tools/usb-live.js` and it all goes over the cable.

**To remove it all:** `tools/uninstall.sh --phone`

## Privacy

**The village view** gets the project folder's name, the kind of agent, its state, the kind of work, and the house's icon. That's it, and there's a test that checks.

**Inside a house**, and when asking permission, the phone needs more: your last request, a short description of the current step, helper jobs, and the exact thing you're approving. That part is encrypted on its way to the phone, and the server only keeps it in memory. Anything that looks like a password or key is hidden from the goal and status, but that's a best guess. Permission requests are shown exactly as they are. Set `"details": false` in the config to turn the inside view off.

- The server only talks to your home network, and only to an app that has your secret key.
- Only your own Mac can send it events.
- It's plain HTTP, because a phone this old can't do modern encryption. Someone already on your Wi-Fi could read the village view and the key for it, but not the insides of houses or permission requests. Don't run this on a network you don't trust.
- Set `"hideNames": true` in `~/.config/claude-palmpre-gadget/config.json` and restart the server to show "Session 1" instead of project names.

And please don't browse the web on a phone that stopped getting updates in 2011.

## What about Claude Duet?

Duet runs in Anthropic's cloud, so my Mac's hooks never see it, and I couldn't find an official way to ask what it's doing. I'd rather say "no status" than make something up.

You can still give your Duet projects houses. You keep the list, and the phone says it isn't live:

```bash
tools/duet.js "Trip plan" --goal "Plan the June road trip"
tools/duet.js "Trip plan" working      # or question, done, listed
tools/duet.js "Trip plan" remove
```

## Good to know

- Claude Code sessions in the cloud don't show up. Only the ones on this Mac do.
- A session that was already open when you add the hooks shows up the next time it does something.
- If a session goes 20 minutes without a peep it "went quiet", and after 3 hours it leaves the village.
- "Has a question" also covers replies that end in a question mark. It's a guess, but a handy one.
- The Pre draws about 10 pictures a second. Fine for pixel art.
- An always-on phone is an always-charging phone. If that old battery starts to swell, stop using it.

## What's in here

| Folder | What it is |
|---|---|
| `server/` | The village server |
| `hooks/` | The hook script and its installer |
| `phone/` | The app that runs on the Pre |
| `tools/` | Art generator, installer, screenshots, Wi-Fi, USB backup |
| `test/` | `node --test test/state.test.js` and `node test/tap.e2e.js` (taps the real buttons in Chrome) |
| `docs/` | The website |
| `PICKUPANDGO.md` | Where things stand, so I (or Claude) can pick it back up |

All the art is drawn by `tools/make_art.py`. No image editor and no borrowed sprites.

## How it got made

I plugged in the phone, told Claude Code what I wanted, and pointed a webcam at the screen so it could see its own work. It did the coding, the drawing and the writing here. I handled Developer Mode, passwords, taste, and "no wizard caps." The whole story is on [the website](http://jeaimehpc.com/claude-palmpre-gadget/#story).

## Credit

- [webOS Archive](https://www.webosarchive.org) for keeping webOS alive.
- [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) by CodeMan38, under the SIL Open Font License (`tools/font/OFL.txt`).
- The characters are my fan-art take on Anthropic's Claude Code mascot, and the village is a nod to handheld monster games. This is an unofficial hobby project. It isn't made or endorsed by Anthropic, Palm, HP, Nintendo or anyone else.

Code is under the [MIT license](LICENSE).
