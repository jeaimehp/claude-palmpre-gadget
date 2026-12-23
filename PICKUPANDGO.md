# Pick up and go

Start here to continue the project, whether you're me or Claude.

## Where it stands
**Working, December 23, 2026.** The village runs on the Palm Pre Plus over Wi-Fi with live Claude Code status, house interiors, project signs and permission buttons.

## Check on it
```bash
tools/service.sh status              # phoneSeenSecondsAgo should be 0 to 2
node --test test/state.test.js       # 16 tests
node test/tap.e2e.js                # taps the permission buttons in Chrome
tools/snap.sh /tmp/pre.png           # exact screenshot from the phone (USB plugged in)
```

## Change something
| To change | Edit | Then run |
|---|---|---|
| Art or characters | `tools/make_art.py` | `python3 tools/make_art.py`, `tools/deploy.sh` |
| How the village behaves | `phone/app.js` | `tools/deploy.sh` |
| What events mean | `server/state.js` | the tests, then `tools/service.sh install` |
| The website demo | nothing, it copies the app | `tools/build-site.sh`, commit, push |

Preview in a browser first: open `phone/index.html?demo`. Add `&at=22` to freeze a moment.

## What lives outside this repo
- `~/.config/claude-palmpre-gadget/config.json`: port and secret keys. Never commit it.
- `~/.config/claude-palmpre-gadget/duet.json`: the Duet project list, once there is one.
- `~/Library/LaunchAgents/com.jeaimehp.claudevillage.plist`: starts the server at login.
- `~/.claude/settings.json`: the hooks. The installer leaves a `.before-village-...` backup beside it.
- The phone backup and the Palm SDK sit in the folder above this one. The backup is personal, so keep it out of here.

## Things that bit us
- **webOS 1.4.5 ignores web fonts.** The lettering is a picture (`letters.png`).
- **No WebSockets.** The app asks once a second instead.
- **Apps can't read `/tmp`.** Over USB, messages go through an app relaunch, which needs no files.
- **`luna-send` prints nothing when run from a script** unless you add `</dev/null`.
- **Checking a backup too soon only checks the Mac's memory.** Remount the phone first, then compare.
- **The webcam sees a white screen** unless you dim the phone. Its normal brightness here is 40.

## Not done yet
- [ ] **First real OK with a finger.** "No" was tested with a real Claude session. OK was only tested on made-up requests, on purpose.
- [ ] Confirm the Mac's own permission question stays up while the phone is asking.
- [ ] **Codex:** open `codex`, type `/hooks` and OK the village hooks, then check it moves in. Not tested with a real session.
- [ ] **Muse Code:** the `muse` command wasn't installed here. After installing it, run `node hooks/install-others.js muse`. Not tested with the real tool.
- [ ] Overnight run: does the screen stay on, and how warm does it get?
- [ ] Claude Duet status. There was no official way to read it as of December 2026, so `tools/duet.js` keeps a list by hand.
- [ ] Test with lots of real sessions at once. 20 pretend agents ran fine at about 11 frames a second.
- [ ] Swiping and tapping, tried by an actual finger.
- [ ] Maybe: answer multiple-choice questions from the phone.

## Log
**December 23, 2026**
1. Found the phone on USB: a Palm Pre Plus. Turned on USB Drive and backed up 3,593 files. The first check was reading the Mac's cache, so it was redone against the phone. All matched.
2. Turned on Developer Mode, installed the webOS SDK Redux driver, read the phone: webOS 1.4.5.1.
3. Test app: 8 moving squares at 47 to 50 frames a second. Messages over USB failed at first, then worked two ways.
4. Joined Wi-Fi from the Mac, since the phone's keyboard doesn't work well.
5. Built the server, hooks and tests. First village drawn.
6. Restyled it like a handheld monster game. Put it on the phone. The session building the village walked into it.
7. Redrew the characters after the Claude Code mascot. Wizard cap out, headset in.
8. Pulled the plug on the server: the phone went dark, then recovered by itself.
9. Wrote the docs and the website, and published them.
10. Permission requests on the phone: encrypted, signed, two taps for OK.
11. Duet projects from a hand-kept list.
12. House interiors with goal, status and helpers. A second real session moved in during testing.
13. Favicons and project drawings on the houses.
14. OpenCode, Codex, Antigravity and Muse Code as neighbors. Real OpenCode (local Qwen4) and Antigravity sessions showed up. My first Antigravity hook made it refuse its own tools, so it now only listens after a tool runs. Don't add a `PreToolUse` hook there.
