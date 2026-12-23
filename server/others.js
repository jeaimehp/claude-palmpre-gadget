'use strict';
// Other coding agents, translated into the same events Claude Code sends. Codex and Muse Code already speak that format;
// Antigravity has its own. OpenCode is translated by its plugin, hooks/opencode-village.js.
const WHO = { codex: 'Codex', opencode: 'OpenCode', muse: 'Muse Code', agy: 'Antigravity' };
const NAMES = { shell: 'Bash', bash: 'Bash', run_command: 'Bash', manage_task: 'Bash', exec_command: 'Bash', bash_input: 'Bash', read: 'Read', read_file: 'Read', view_file: 'Read', list: 'LS', ls: 'LS', list_dir: 'LS', glob: 'Glob', grep: 'Grep', skill: 'Skill',
  edit: 'Edit', edit_file: 'Edit', replace_file_content: 'Edit', multi_edit: 'Edit', patch: 'Edit', apply_patch: 'Edit', write: 'Write', write_file: 'Write', write_to_file: 'Write', todowrite: 'TodoWrite', update_plan: 'TodoWrite',
  webfetch: 'WebFetch', web_fetch: 'WebFetch', websearch: 'WebSearch', web_search: 'WebSearch', search_web: 'WebSearch', task: 'Agent', subagent: 'Agent', agent: 'Agent', spawn_agent: 'Agent', invoke_subagent: 'Agent', send_message: 'SendMessage', question: 'AskUserQuestion', ask_question: 'AskUserQuestion', request_user_input: 'AskUserQuestion' };
const toolName = n => { n = String(n || ''); return Object.hasOwn(NAMES, n.toLowerCase()) ? NAMES[n.toLowerCase()] : n; };
function input(i) {
  i = i && typeof i === 'object' ? i : {}; const o = Object.assign({}, i), sub = Array.isArray(i.Subagents) && i.Subagents[0] || {};
  o.file_path = i.file_path || i.filePath || i.path || i.Path || (/^\*\*\* (?:Update|Add|Delete) File: (.+)$/m.exec(String(i.command || i.patchText || '')) || [])[1];
  o.description = i.description || i.toolSummary || sub.Role; o.subagent_type = i.subagent_type || i.agent || sub.TypeName; return o;
}
function agy(e) {
  const root = e.rootConversationId || e.conversationId, o = { session_id: root, cwd: e.cwd || (e.workspacePaths || [])[0], model: e.modelName, prompt: e.lastUserInput };
  if (root !== e.conversationId) { o.agent_id = e.conversationId; o.agent_type = 'helper'; }
  const c = e.toolCall || {}; o.tool_name = c.name; o.tool_input = c.args;
  switch (e.hookEventName) {
    case 'SessionStart': o.hook_event_name = 'SessionStart'; break;
    // The village only hears about a tool after it ran. Some versions treat any answer to a before-hook as a no, so there isn't one.
    case 'PostToolUse': o.hook_event_name = !c.name || c.name === 'ask_question' ? 'Thinking' : 'PreToolUse'; break;
    case 'PreInvocation': o.hook_event_name = e.invocationNum === 0 && !o.agent_id ? 'UserPromptSubmit' : 'Working'; break;
    case 'Stop': o.hook_event_name = o.agent_id ? 'SubagentStop' : e.fullyIdle === false ? 'Thinking' : e.terminationReason === 'ERROR' ? 'StopFailure' : e.terminationReason === 'USER_CANCELED' ? 'Interrupt' : 'Stop'; break;
    default: return null;
  }
  return o;
}
function translate(who, e, ev) {
  if (!Object.hasOwn(WHO, who) || !e || typeof e !== 'object') return null;
  if (who === 'agy') e = agy(Object.assign({}, e, { hookEventName: e.hookEventName || ev })); // older versions leave the name out
  if (!e || typeof e.session_id !== 'string') return null;
  const o = Object.assign({}, e, { who, session_id: who + ':' + e.session_id }); delete o.transcript_path; // only Claude's log format is known
  if (e.tool_name) { o.tool_name = toolName(e.tool_name); o.tool_input = input(e.tool_input); }
  return o;
}
module.exports = { WHO, translate };
