'use strict';
// Turns Claude Code hook events into a small, safe picture of who is doing what.
// view() is the public picture: names, states and kinds of work. house() has the goal and current step, for the encrypted inside view.
const crypto = require('crypto'), { tidy, isGoal, step, fromLog } = require('./details');
const path = require('path');

const MIN = 60 * 1000;
const LIMITS = { session: 3 * 60 * MIN, guest: 60 * MIN, helper: 45 * MIN, quiet: 20 * MIN, doze: 5 * MIN };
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
    if (typeof e.cwd === 'string' && !s.n) s.dir = e.cwd, s.n = clean(path.basename(e.cwd), 24) || 'home';
    if (e.who) s.w = e.who; if (typeof e.model === 'string' && e.who && !e.agent_id) { s.m = clean(e.model, 24); s.local = e.local === true; }
    s.seen = t; if (typeof e.transcript_path === 'string') s.file = e.transcript_path;
    let who = s;
    if (typeof e.agent_id === 'string' && name !== 'SubagentStop') {
      const h = hash(e.agent_id);
      who = s.helpers.get(h);
      if (!who) { who = { id: h, n: clean(e.agent_type, 20) || 'helper', s: 'work', a: 'think', since: t, seen: t }; s.helpers.set(h, who); }
    }
    switch (name) {
      case 'SessionStart': if (e.source !== 'compact') this.set(s, 'idle', 'rest'); break;
      case 'UserPromptSubmit': this.set(s, 'work', 'think'); s.now = ''; if (isGoal(e.prompt)) s.goal = tidy(e.prompt, 200); break;
      case 'SubagentStart': this.set(who, 'work', 'think'); this.brief(s, who); break;
      case 'SubagentStop': if (e.agent_id) s.helpers.delete(hash(e.agent_id)); break;
      case 'PreToolUse':
        who.now = step(e); if (who !== s && !who.job) this.brief(s, who);
        if (/^(Agent|Task)$/.test(e.tool_name) && e.tool_input) (s.jobs = (s.jobs || []).slice(-19)).push({ type: clean(e.tool_input.subagent_type || 'general-purpose', 20), job: tidy(e.tool_input.description, 80) });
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
      case 'Thinking': this.set(who, 'work', 'think'); break;
      case 'Working': this.set(who, 'work', who.s === 'work' ? null : 'think'); break;
      case 'Interrupt': this.set(s, 'idle', 'rest'); break;
      case 'StopFailure': this.set(s, 'error', 'rest'); break;
    }
    return true;
  }
  // A helper's job is the description it was launched with, matched by kind in launch order.
  brief(s, h) { const l = s.jobs || [], i = l.findIndex(j => j.type === h.n); if (i >= 0) h.job = l.splice(i, 1)[0].job; }
  house(id) {
    this.sweep(); const s = this.sessions.get(id); if (!s) return null; const t = this.now(), age = x => Math.max(0, Math.round((t - x.since) / 1000));
    if (!s.goal && s.file) s.goal = fromLog(s.file);
    return { w: s.w, m: s.m, local: s.local || undefined, n: s.n || 'session', goal: s.goal || '', now: s.now || '', s: s.s, a: s.a, t: age(s), in: [...s.helpers.values()].slice(0, 6).map(h => ({ id: h.id, n: h.n, job: h.job || '', now: h.now || '', s: h.s, a: h.a, t: age(h) })) };
  }
  nameOf(sid) { const s = this.sessions.get(hash(sid)); return s && s.n || 'Claude'; }
  answered(e) { const s = this.sessions.get(hash(e.session_id)), w = s && (e.agent_id ? s.helpers.get(hash(e.agent_id)) : s); if (w && w.s === 'ask') this.set(w, 'work', 'think'); }
  asking(s) { return s.s === 'ask' || [...s.helpers.values()].some(h => h.s === 'ask'); }

  sweep() {
    const t = this.now();
    for (const [id, s] of this.sessions) {
      if (t - s.seen > (s.w && s.s === 'idle' ? LIMITS.guest : LIMITS.session)) { this.sessions.delete(id); continue; }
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
      const sign = opts && opts.signs ? opts.signs.of(s.dir) : null;
      out.push({ id: s.id, i: sign ? sign.kind : undefined, pic: sign && sign.png ? 1 : undefined, w: s.w, k: 'code', n: hide ? 'Session ' + i : s.n || 'session', s: s.s, a: s.a, t: age(s) });
      for (const h of s.helpers.values()) out.push({ id: h.id, p: s.id, w: s.w, k: 'helper', n: h.n, s: h.s, a: h.a, t: age(h) });
    }
    return { v: 1, agents: out, duet: 'unavailable' };
  }
}
module.exports = { World, LIMITS, activity, endsWithQuestion, hash };
