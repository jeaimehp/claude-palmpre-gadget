// OpenCode plugin: tells the village what OpenCode is doing. It only watches, and it never holds OpenCode up.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const URL_ = 'http://127.0.0.1:' + (process.env.GADGET_PORT || 8787) + '/event?who=opencode';

// Is this provider on this Mac or the home network? Only the yes or no is passed on, never the address.
function isLocal(provider) {
  for (const f of ['opencode.jsonc', 'opencode.json']) try {
    const raw = fs.readFileSync(path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'opencode', f), 'utf8');
    const c = JSON.parse(raw.replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m, s) => s || '').replace(/("(?:\\.|[^"\\])*")|,(?=\s*[}\]])/g, (m, s) => s || ''));
    const h = new URL(c.provider[provider].options.baseURL).hostname; return !h.includes('.') || /\.(local|lan|home\.arpa)$|^(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(h);
  } catch (e) { /* no such provider here */ }
  return false;
}
export default {
  id: 'claude-village',
  setup(ctx) {
    const stop = new AbortController(), here = ctx.location.directory, known = new Map(), tools = new Map(), texts = new Map(), models = new Map(); let line = Promise.resolve();
    const send = b => { line = line.then(() => fetch(URL_, { method: 'POST', headers: { 'X-Gadget': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(b), signal: AbortSignal.timeout(1500) })).then(() => {}, () => {}); };
    async function origin(id) { // a session started by another session is its helper
      if (known.has(id)) return known.get(id); let root = id, type = 'helper';
      for (let n = 0; n < 5; n++) { let s; try { s = await ctx.session.get({ sessionID: root }); } catch (e) { break; } s = s && s.data || s; if (root === id && s && s.agent) type = typeof s.agent === 'string' ? s.agent : 'helper'; if (!s || !s.parentID) break; root = s.parentID; }
      const o = root === id ? { session_id: id } : { session_id: root, agent_id: id, agent_type: type }; known.set(id, o); if (known.size > 200) known.delete(known.keys().next().value); return o;
    }
    async function on(e) {
      const d = e.data || {}, id = d.sessionID || (d.form && d.form.sessionID) || (d.info && d.info.sessionID); if (!id) return;
      if (e.location ? e.location.directory !== here : !known.has(id)) return; // another folder's copy of this plugin has it
      const o = await origin(id), say = (name, more) => send(Object.assign({ hook_event_name: name, cwd: here }, o, more));
      switch (e.type) {
        case 'session.inbox.enqueued': if (o.agent_id) say('SubagentStart'); else if (d.item && d.item.type === 'user') say('UserPromptSubmit', { prompt: String(d.item.payload && d.item.payload.text || '').replace(/^"([\s\S]*)"$/, '$1') }); break;
        case 'session.step.started': { const m = d.model || {}; if (!models.has(m.providerID)) models.set(m.providerID, isLocal(m.providerID)); say('Thinking', o.agent_id ? {} : { model: m.id, local: models.get(m.providerID) }); break; }
        case 'session.tool.input.started': tools.set(d.id, d.name); break;
        case 'session.tool.called': say('PreToolUse', { tool_name: tools.get(d.id) || 'tool', tool_input: d.input }); break;
        case 'session.tool.success': case 'session.tool.failed': tools.delete(d.id); say('PostToolUse'); break;
        case 'permission.asked': say('PermissionRequest', { tool_name: d.action || 'tool' }); break;
        case 'form.created': say('Elicitation'); break;
        case 'permission.replied': case 'form.replied': case 'form.cancelled': say('ElicitationResult'); break;
        case 'session.text.ended': texts.set(id, String(d.text || '').slice(-400)); break;
        case 'session.execution.succeeded': say(o.agent_id ? 'SubagentStop' : 'Stop', { last_assistant_message: texts.get(id) }); texts.delete(id); break;
        case 'session.execution.failed': say(o.agent_id ? 'SubagentStop' : 'StopFailure'); break;
        case 'session.execution.interrupted': say(o.agent_id ? 'SubagentStop' : 'Interrupt'); break;
        case 'session.deleted': say(o.agent_id ? 'SubagentStop' : 'SessionEnd'); known.delete(id); break;
      }
    }
    (async () => { try { for await (const e of ctx.event.subscribe({ signal: stop.signal })) try { await on(e); } catch (x) { /* never bother OpenCode */ } } catch (x) { /* stopped */ } })();
    return () => stop.abort();
  }
};
