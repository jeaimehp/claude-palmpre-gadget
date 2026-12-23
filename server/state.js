'use strict';
// Turns Claude Code hook events into a small, safe picture of who is doing what.
// Only the fields read here are kept. Prompts, commands, code and file names are never stored.
const crypto = require('crypto');
const path = require('path');

const MIN = 60 * 1000;
const LIMITS = { session: 3 * 60 * MIN, helper: 45 * MIN, quiet: 20 * MIN, doze: 5 * MIN };
const TOOLS = {
  Read: 'read', Grep: 'read', Glob: 'read', LS: 'read', LSP: 'read', NotebookRead: 'read', ToolSearch: 'read', Skill: 'read',
  Edit: 'edit', Write: 'edit', MultiEdit: 'edit', NotebookEdit: 'edit', TodoWrite: 'plan', TaskCreate: 'plan', TaskUpdate: 'plan', EnterPlanMode: 'plan',
  Bash: 'run', BashOutput: 'run', Monitor: 'run', WebFetch: 'web', WebSearch: 'web', Agent: 'team', Task: 'team', Workflow: 'team', SendMessage: 'team'
};
const ASKING = { AskUserQuestion: 1, ExitPlanMode: 1 };
const hash = s => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 8);
const clean = (s, n) => String(s || '').replace(/[^\w .+-]/g, '').slice(0, n);
const activity = t => TOOLS[t] || (/chrome|browser|web|fetch|search/i.test(t || '') ? 'web' : 'tool');
const endsWithQuestion = m => typeof m === 'string' && /\?["')*_\s]*$/.test(m.trim());

class World {
  constructor(now) { this.now = now || Date.now; this.sessions = new Map(); }

  set(who, state, act) {
    const t = this.now();
    if (who.s !== state) { who.s = state; who.since = t; }
    if (act) who.a = act;
    who.seen = t;
  }

  event(e) {
    if (!e || typeof e.session_id !== 'string' || typeof e.hook_event_name !== 'string') return false;
    const id = hash(e.session_id), name = e.hook_event_name, t = this.now();
    if (name === 'SessionEnd') return this.sessions.delete(id);
    let s = this.sessions.get(id);
    if (!s) { s = { id, s: 'idle', a: 'rest', since: t, seen: t, helpers: new Map() }; this.sessions.set(id, s); }
    if (typeof e.cwd === 'string' && !s.n) s.n = clean(path.basename(e.cwd), 24) || 'home';
    s.seen = t;
    let who = s;
    if (typeof e.agent_id === 'string' && name !== 'SubagentStop') {
      const h = hash(e.agent_id);
      who = s.helpers.get(h);
      if (!who) { who = { id: h, n: clean(e.agent_type, 20) || 'helper', s: 'work', a: 'think', since: t, seen: t }; s.helpers.set(h, who); }
    }
    switch (name) {
      case 'SessionStart': if (e.source !== 'compact') this.set(s, 'idle', 'rest'); break;
      case 'UserPromptSubmit': this.set(s, 'work', 'think'); break;
      case 'SubagentStart': this.set(who, 'work', 'think'); break;
      case 'SubagentStop': if (e.agent_id) s.helpers.delete(hash(e.agent_id)); break;
      case 'PreToolUse':
        if (ASKING[e.tool_name]) this.set(who, 'ask', 'question'); else this.set(who, 'work', activity(e.tool_name));
        break;
      case 'PostToolUse': case 'PostToolUseFailure': case 'PermissionDenied':
        this.set(who, 'work', who.s === 'ask' ? 'think' : null); break;
      case 'PermissionRequest': this.set(who, 'ask', ASKING[e.tool_name] ? 'question' : 'permission'); break;
      case 'Elicitation': this.set(who, 'ask', 'question'); break;
      case 'ElicitationResult': this.set(who, 'work', 'think'); break;
      case 'Notification':
        if (e.notification_type === 'permission_prompt') { if (!this.asking(s)) this.set(who, 'ask', 'permission'); }
        else if (/^(elicitation_dialog|elicitation_url_dialog|agent_needs_input)$/.test(e.notification_type)) this.set(who, 'ask', 'question');
        break;
      case 'Stop': endsWithQuestion(e.last_assistant_message) ? this.set(s, 'ask', 'question') : this.set(s, 'done', 'rest'); break;
      case 'StopFailure': this.set(s, 'error', 'rest'); break;
    }
    return true;
  }
  asking(s) { return s.s === 'ask' || [...s.helpers.values()].some(h => h.s === 'ask'); }

  sweep() {
    const t = this.now();
    for (const [id, s] of this.sessions) {
      if (t - s.seen > LIMITS.session) { this.sessions.delete(id); continue; }
      for (const [h, x] of s.helpers) if (t - x.seen > LIMITS.helper) s.helpers.delete(h);
      if (s.s === 'work' && !s.helpers.size && t - s.seen > LIMITS.quiet) { s.s = 'quiet'; s.since = s.seen; }
      if (s.s === 'done' && t - s.since > LIMITS.doze) { s.s = 'idle'; s.since += LIMITS.doze; }
    }
  }

  view(opts) {
    this.sweep();
    const t = this.now(), out = [], hide = opts && opts.hideNames;
    let i = 0;
    for (const s of this.sessions.values()) {
      i++;
      const age = x => Math.max(0, Math.round((t - x.since) / 1000));
      out.push({ id: s.id, k: 'code', n: hide ? 'Session ' + i : s.n || 'session', s: s.s, a: s.a, t: age(s) });
      for (const h of s.helpers.values()) out.push({ id: h.id, p: s.id, k: 'helper', n: h.n, s: h.s, a: h.a, t: age(h) });
    }
    return { v: 1, agents: out, duet: 'unavailable' };
  }
}
module.exports = { World, LIMITS, activity, endsWithQuestion, hash };
