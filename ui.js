import { div, svg } from "gpui-kit";
import { v_flex, h_flex, Input, Scrollbar } from "gpui-base";
import { worktreeSpaces } from "./context.js";

// The panel's pieces (all but the diff), drawn from the BranchReview view `v`; clicks call its methods.

const stop = (_e, cx) => cx.stop_propagation();
const line = (color, msg) => div().flex_none().px(14).py(6).text_size(12).text_color(color).child(msg);
// Marks what the pointer is on (`key`), so its buttons show only then.
const track = (v, key) => (on, cx) => {
  if (on) v.hover = key; else if (v.hover === key) v.hover = null; else return;
  cx.notify();
};

// A small text button. `dbl`: destructive, the first click arms it (red) for a second, a second click runs it.
function button(v, t, id, label, onTap, dbl) {
  const armed = dbl && v.armed === id;
  return div().id(id).h(20).min_w(20).px(6).flex().items_center().justify_center().rounded(5).flex_none().text_size(12).text_color(armed ? t.ansi1 : t.muted).cursor_pointer()
    .when(armed, (e) => e.bg(t.ansi1 + "30")).hover((s) => s.bg(armed ? t.ansi1 + "40" : t.hover)).on_mouse_down("left", stop)
    .on_click((_e, cx) => {
      cx.stop_propagation();
      if (!dbl) return onTap(cx);
      if (v.armed === id) { v.armed = null; onTap(cx); }
      else { v.armed = id; cx.notify(); cx.timer.after(1000, (cx) => { if (v.armed === id) { v.armed = null; cx.notify(); } }); }
    }).child(label);
}

// A footer button (Commit, Merge, Pull, Push); the caller adds its colors.
const bigButton = (id, enabled, onTap, label) => div().id(id).h(30).px(12).flex().flex_1().min_w(0).items_center().justify_center().rounded(8).text_size(12)
  .when(enabled, (e) => e.cursor_pointer()).on_click((_e, cx) => onTap(cx)).child(div().truncate().child(label));

// A section's label and count; its buttons (`right`) show while the pointer is on it.
function heading(v, t, id, title, count, right) {
  return h_flex().id(`br-h-${id}`).h(28).flex_none().px(14).gap(6).items_center().text_size(12).on_hover(track(v, `h-${id}`))
    .child(div().flex_none().text_color(t.muted).child(title))
    .child(div().flex_1().text_color(t.dim).child(String(count)))
    .when(Boolean(right) && v.hover === `h-${id}`, (e) => e.children(right));
}

// Branch name, how far behind its upstream, Fetch.
export function header(v, t) {
  const icon = svg("mods/branch-review/refresh.svg");
  return h_flex().h(40).flex_none().pl(14).pr(10).gap(8).items_center()
    .child(div().min_w(0).font_semibold().truncate().child(v.branch || "Branch review"))
    .when(v.upBehind > 0, (e) => e.child(div().flex_none().text_size(12).text_color(t.dim).child(`↓${v.upBehind}`)))
    .child(div().flex_1())
    .when(Boolean(v.root), (e) => e.child(button(v, t, "fetch", (v.fetching ? icon.spin(900) : icon).size(14).flex_none(), (cx) => v.fetchNow(cx))));
}

// Why there is little or nothing to show: an error, the first load, no folder, no main.
export function status(v, t) {
  if (v.error) return [line(t.muted, v.error)];
  if (!v.root) return [line(t.dim, v.loading ? "Loading…" : "No folder")];
  return v.base ? [] : [line(t.dim, "No local main or master branch")];
}

// The branch's commits, one line each; the selected one also shows its hash and author.
export function commitList(v, t) {
  const commits = v.commits;
  if (!commits.length) return [];
  return [v_flex().flex_none()
    .child(heading(v, t, "commits", "Commits", commits.length))
    .child(div().flex_none().h(Math.min(commits.length * 28 + (v.sel ? 16 : 0) + 6, 200)).relative()
      .child(v_flex().id("br-commits").absolute().inset_0().overflow_y_scroll().px(6).pb(6)
        .children(commits.map((c) => {
          const on = v.sel === c.sha;
          return v_flex().id(`br-c-${c.sha}`).h(on ? 44 : 28).flex_none().px(8).justify_center().rounded(7).cursor_pointer().when(on, (e) => e.bg(t.selected)).hover((s) => s.bg(on ? t.selected : t.hover)).on_click((_e, cx) => v.pickCommit(c.sha, cx))
            .child(h_flex().gap(8).items_center().child(div().flex_1().min_w(0).truncate().child(c.subject)).child(div().flex_none().text_size(11).text_color(t.dim).child(c.when)))
            .when(on, (e) => e.child(div().truncate().text_size(11).text_color(t.dim).child(`${c.short} · ${c.author}`)));
        })))
      .child(Scrollbar.vertical("br-commits").absolute().inset_0()))];
}

// One list of files (`kind`: commit, staged or changes) under its heading. `right`: buttons for all of them, `actions`: per file.
function fileSection(v, t, title, list, kind, right, actions) {
  return v_flex().flex_none()
    .child(heading(v, t, kind, title, list.length, right))
    .child(div().flex_none().h(Math.min(list.length * 28 + 6, 170)).relative()
      .child(v_flex().id(`br-${kind}`).absolute().inset_0().overflow_y_scroll().px(6).pb(6).children(list.map((f) => {
        // An untracked repository is listed as a folder: "dir/name/".
        const parts = f.path.replace(/\/$/, "").split("/"), name = parts.pop(), key = `${kind}-${f.path}`;
        const buttons = actions && v.hover === key;
        return h_flex().id(`br-${key}`).h(28).flex_none().px(8).gap(8).items_center().rounded(7).cursor_pointer().when(v.open === f.path && v.kind === kind, (e) => e.bg(t.selected)).hover((s) => s.bg(t.hover)).on_hover(track(v, key)).on_click((_e, cx) => v.pickFile(f.path, cx, kind))
          .child(div().w(12).flex_none().text_size(11).text_color(f.status === "A" || f.status === "U" ? t.ansi2 : f.status === "D" ? t.ansi1 : t.dim).child(f.status))
          .child(h_flex().flex_1().min_w(0).gap(8).items_center().child(div().max_w(220).flex_none().truncate().child(name)).child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.dim).child(parts.join("/"))))
          .when(!buttons && f.add > 0, (e) => e.child(div().flex_none().text_size(11).text_color(t.ansi2).child(`+${f.add}`))).when(!buttons && f.del > 0, (e) => e.child(div().flex_none().text_size(11).text_color(t.ansi1).child(`−${f.del}`)))
          .when(Boolean(buttons), (e) => e.child(h_flex().flex_none().gap(2).children(actions.map((a) => button(v, t, `${kind}-${a.label}-${f.path}`, a.label, (cx) => a.run(f, cx), a.dbl)))));
      })))
      .child(Scrollbar.vertical(`br-${kind}`).absolute().inset_0()));
}

// The selected commit's files, or Staged and Changes (each when it has any).
export function fileSections(v, t) {
  if (!v.root) return [];
  if (v.sel) return [fileSection(v, t, "Files in commit", v.files, "commit")];
  const out = [];
  if (v.staged.length) out.push(fileSection(v, t, "Staged", v.staged, "staged",
    [button(v, t, "unstage-all", "−", (cx) => v.unstage(null, cx)), button(v, t, "discard-staged", "⟲", (cx) => v.revert(null, cx), true)],
    [{ label: "−", run: (f, cx) => v.unstage(f.path, cx) },
     { label: "⟲", dbl: true, run: (f, cx) => v.revert(f.path, cx) }]));
  if (v.changes.length) out.push(fileSection(v, t, "Changes", v.changes, "changes",
    [button(v, t, "stage-all", "+", (cx) => v.stage(null, cx)), button(v, t, "discard-all", "⟲", (cx) => v.discard(null, cx), true)],
    [{ label: "+", run: (f, cx) => v.stage(f.path, cx) },
     { label: "⟲", dbl: true, run: (f, cx) => v.discard(f, cx) }]));
  return out.length || v.error ? out : [line(t.dim, "No pending changes")];
}

// The last action's outcome, and the offer to delete a merged worktree.
export function notices(v, t) {
  const out = [], c = v.cleanup;
  if (v.note) out.push(div().flex_none().px(10).pt(8).text_size(11).text_color(/^(Merged|Pushed|Pulled|Deleted)/.test(v.note) ? t.ansi2 : t.ansi1).child(v.note));
  if (c) out.push(div().flex_none().px(10).pt(8).child(h_flex().px(10).py(6).gap(8).items_center().rounded(8).border_1().border_color(t.border).bg(t.raised).text_size(11)
    .child(div().flex_1().min_w(0).truncate().text_color(t.muted).child(`${c.branch} is merged into ${v.base}. Delete the branch and its worktree${worktreeSpaces(c.worktree, v.on).length ? " and close its space" : ""}?${c.locked !== null ? ` (worktree locked${c.locked ? ": " + c.locked : ""})` : ""}`))
    .child(button(v, t, "cleanup-yes", v.busy === "cleanup" ? "Deleting…" : "Delete", (cx) => v.cleanUp(cx)))
    .child(button(v, t, "cleanup-no", "Keep", (cx) => v.keepWorktree(cx)))));
  return out;
}

// Commit message (with the AI button); below it Commit, and Merge (on a branch) or Pull/Push (on main),
// each only when it can run, is running, or says what blocks it.
export function footer(v, t) {
  const canAi = v.canGenerate(), icon = svg("mods/branch-review/ai.svg"), out = [];
  const plain = (e, on, red) => e.border_1().border_color(red ? t.ansi1 : t.border).text_color(on ? t.foreground : red ? t.ansi1 : t.dim);
  if (v.busy === "commit" || v.message.trim()) {
    const can = v.canCommit();
    out.push(bigButton("br-commit", can, (cx) => v.commit(cx), v.busy === "commit" ? "Committing…" : v.staged.length ? "Commit" : "Stage files to commit")
      .bg(can ? t.solid : t.raised).text_color(can ? t.solid_foreground : t.dim));
  }
  if (v.onBase()) {
    const behind = v.upBehind > 0;
    if (v.busy === "pull" || (behind && v.busy !== "push")) out.push(plain(bigButton("br-push", v.canPull(), (cx) => v.pull(cx), v.busy === "pull" ? "Pulling…" : v.dirty ? `Pull ${v.base} (commit or discard first)` : v.diverged() ? `Diverged: pull & merge (${v.upBehind}↓ ${v.unpushed}↑)` : `Pull ${v.base} (${v.upBehind})`), v.canPull(), v.diverged()));
    else if (v.busy === "push" || v.unpushed !== 0) out.push(plain(bigButton("br-push", v.canPush(), (cx) => v.push(cx), v.busy === "push" ? "Pushing…" : v.unpushed ? `Push ${v.base} (${v.unpushed})` : `Push ${v.base}`), v.canPush()));
  } else if (v.busy === "merge" || v.canMerge()) {
    out.push(plain(bigButton("br-merge", v.canMerge(), (cx) => v.merge(cx), v.busy === "merge" ? "Merging (AI resolves conflicts)…" : `Merge to ${v.base}`), v.canMerge()));
  }
  return v_flex().flex_none().p(10).gap(8).border_t(1).border_color(t.border)
    .child(div().id("br-commit-message").h(32).flex_none().px(10).flex().items_center().rounded(8).border_1().border_color(v.typing ? t.accent : t.border).cursor_text().on_mouse_down("left", stop).child(Input.new(v.input).h_full().flex_1().min_w(0).text_size(12).text_color(t.foreground))
      .child(div().id("br-ai").h(20).w(20).ml(6).flex().items_center().justify_center().flex_none().rounded(5).text_color(canAi ? t.accent : t.dim).when(canAi, (e) => e.cursor_pointer().hover((s) => s.bg(t.hover))).on_mouse_down("left", stop).on_click((_e, cx) => { cx.stop_propagation(); v.generate(cx); }).child((v.busy === "ai" ? icon.spin(900) : icon).size(14).flex_none())))
    .when(out.length > 0, (e) => e.child(h_flex().gap(8).children(out)));
}
