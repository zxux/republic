// ==UserScript==
// @name         X Dida365
// @namespace    dotfiles/x-dida365
// @version      1.1.4
// @description  滴答清单：界面清理、任务时间与回顾视图
// @author       X
// @icon         https://cncdn.dida365.com/web/static/img/apple-touch-icon-180x180.png
// @match        https://dida365.com/webapp
// @match        https://dida365.com/webapp/*
// @run-at       document-start
// @noframes
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==

(() => {
	'use strict';
	if (window.top !== window.self || location.hostname !== 'dida365.com' ||
		!/^\/webapp(?:\/|$)/.test(location.pathname) || document.getElementById('x-dida-ui')) return;

	const SELECTOR = {
		list: '#task-list-content',
		row: 'li.task',
		source: '.project-hint',
		tag: '.tag-name',
		title: '.title .tasklist-static-title-editor',
		detailCaption: '#task-detail-view #td-caption',
		group: '.section-header',
		upgrade: '.upgrade-button',
		marketing: '.popup.upgrade-payment',
		dialog: '.popup-cover, [role="dialog"], dialog, .ant-modal',
	};
	const OPTIONS = [
		['deduplicate', '来源去重', '隐藏收集箱来源，以及与当前视图相同的标签或清单名。', true],
		['promotions', '清理会员推广', '隐藏升级推广；保留主动打开的付费说明。', true],
		['systemFont', '系统字体', '使用系统中文与 Emoji 字体，不覆盖编辑器内的字体设置。', true],
		['preview', '长标题全文预览', '悬停截断标题，或用 Tab 聚焦任务时查看全文。', true],
		['taskTimestamps', '任务时间', '在任务详情里显示创建与最后修改时间。', true],
		['foldCompleted', '自动折叠已完成', '进入视图时折叠一次，之后仍可手动展开。', false],
		['idleHabit', '闲置进入习惯页', '闲置 3 分钟后进入习惯页；编辑或打开弹窗时不跳转。', false],
	];
	const defaults = Object.fromEntries(OPTIONS.map(([key, , , value]) => [key, value]));
	const STORAGE_KEY = 'x-dida365.settings.v1';
	const saved = GM_getValue(STORAGE_KEY, {});
	let settings = Object.fromEntries(Object.entries(defaults).map(([key, value]) =>
		[key, typeof saved?.[key] === 'boolean' ? saved[key] : value]));
	const HIDDEN = 'data-x-dida-hidden';
	const controller = new AbortController();
	const listen = (node, type, fn, options = {}) =>
		node.addEventListener(type, fn, { ...options, signal: controller.signal });
	const normalize = text => text.normalize('NFC').replace(/[\uFE0E\uFE0F]/g, '').trim();
	const visible = node => !!node?.getClientRects().length;
	let hidden = new Set();
	let idleTimer;
	let previewTimer;
	let foldedView = null;
	let currentView = '';
	let renderedContext = null;
	let lastInteraction = performance.now();
	const protectedPopups = new WeakSet([...document.querySelectorAll(SELECTOR.marketing)].filter(visible));
	const dismissedPopups = new WeakSet();
	const LIGHT_THEME_COLOR = '#f5f5f5';
	const DARK_THEME = 'body[data-theme$="dark-theme"]';
	let themeMeta;
	let originalThemeColor;

	function syncPwaThemeColor() {
		const { head, body } = document;
		// Wait for the parser to finish the head so we can reuse its theme-color.
		if (!head || !body) return;
		const color = body.matches(DARK_THEME)
			? getComputedStyle(body).getPropertyValue('--main-background-color').trim() || '#242424'
			: LIGHT_THEME_COLOR;
		const meta = head.querySelector('meta[name="theme-color"]');
		if (!meta) {
			themeMeta = document.createElement('meta');
			themeMeta.name = 'theme-color';
			themeMeta.content = color;
			originalThemeColor = undefined;
			head.append(themeMeta);
			return;
		}
		if (meta !== themeMeta) {
			themeMeta = meta;
			originalThemeColor = meta.getAttribute('content');
		}
		if (meta.content !== color) meta.content = color;
	}

	const timePillStyles = `
		.x-dida-task-times { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 6px;
			font-size: 12px; line-height: 1.45; font-variant-numeric: tabular-nums; color: var(--x-dida-muted); }
		.x-dida-time-pill { display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px;
			border-radius: 999px; background: var(--x-dida-soft); white-space: nowrap; }
		.x-dida-time-pill[data-time-kind="created"] { background: var(--x-dida-tint); color: var(--x-dida-accent-ink); }
		.x-dida-time-pill .x-dida-time-label { font-weight: 550; }
		.x-dida-time-pill time { color: var(--x-dida-ink); }
	`;
	const style = document.createElement('style');
	style.id = 'x-dida-style';
	style.textContent = `
		[${HIDDEN}] { display: none !important; }
		html[data-x-dida-deduplicate] #task-list-content li.task:has(> a[projectid^="inbox"]) .project-hint,
		html[data-x-dida-promotions] .upgrade-button { display: none !important; }
		html[data-x-dida-system-font] :is(#root, #left-view, #leftListView,
			#project-name-bar, #task-list-content, #task-list-content .title) {
			font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI",
				"PingFang SC", "Microsoft YaHei", sans-serif, "Apple Color Emoji", "Segoe UI Emoji" !important;
		}
		#x-dida-settings-button {
			all: initial; box-sizing: border-box; display: inline-flex; flex: none; cursor: pointer;
			align-items: center; justify-content: center; width: 28px; height: 28px;
			font: 18px/1 system-ui, sans-serif; color: inherit;
			padding: 4px; margin: 0 8px; border-radius: 6px;
		}
		#x-dida-settings-button:hover { background: color-mix(in srgb, currentColor 8%, transparent); }
		#x-dida-settings-button:focus-visible { outline: 2px solid Highlight; }
		:is(#x-dida-ui, #x-dida-detail-times) {
			--x-dida-scheme: light;
			--x-dida-accent: var(--primary-color, Highlight);
			--x-dida-surface: ${LIGHT_THEME_COLOR};
			--x-dida-ink: var(--front-color, CanvasText);
			--x-dida-muted: color-mix(in srgb, var(--x-dida-ink) 66%, var(--x-dida-surface));
			--x-dida-soft: color-mix(in srgb, var(--x-dida-ink) 5%, var(--x-dida-surface));
			--x-dida-line: color-mix(in srgb, var(--x-dida-ink) 11%, var(--x-dida-surface));
			--x-dida-tint: color-mix(in srgb, var(--x-dida-accent) 12%, var(--x-dida-surface));
			--x-dida-accent-ink: color-mix(in srgb, var(--x-dida-accent) 72%, var(--x-dida-ink));
		}
		${DARK_THEME} :is(#x-dida-ui, #x-dida-detail-times) {
			--x-dida-scheme: dark;
			--x-dida-surface: var(--main-background-color, Canvas);
		}
		#x-dida-detail-times { color-scheme: var(--x-dida-scheme); padding: 4px 24px 8px; }
		${timePillStyles}
	`;
	// document-start guarantees html, but head and body may not exist yet.
	(document.head || document.documentElement).append(style);

	const host = document.createElement('div');
	host.id = 'x-dida-ui';
	host.style.setProperty('all', 'initial', 'important');
	const ui = host.attachShadow({ mode: 'open' });
	ui.innerHTML = `
		<style>
			dialog, #preview {
				box-sizing: border-box; color-scheme: var(--x-dida-scheme); color: var(--x-dida-ink); background: var(--x-dida-surface);
				font: 14px/1.5 system-ui, sans-serif; text-align: left; direction: ltr;
				border: 1px solid var(--x-dida-line); border-radius: 14px; box-shadow: 0 12px 40px #0003;
			}
			dialog { width: min(440px, calc(100vw - 32px)); max-height: calc(100dvh - 32px); padding: 20px; overflow: auto; }
			dialog::backdrop { background: #0003; }
			h2 { font: 650 18px/1.4 system-ui, sans-serif; margin: 0 0 14px; }
			#options { border-block: 1px solid var(--x-dida-line); }
			#options label { display: grid; grid-template-columns: 20px 1fr; gap: 10px; padding: 10px 0; cursor: pointer; }
			#options label + label { border-block-start: 1px solid var(--x-dida-soft); }
			#options input { margin: 3px 0 0; width: 16px; height: 16px; accent-color: var(--x-dida-accent); }
			small { display: block; color: var(--x-dida-muted); font-size: 12px; margin-top: 3px; }
			footer { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
			button { font: inherit; color: inherit; background: var(--x-dida-soft); border: 1px solid transparent;
				border-radius: 8px; padding: 6px 12px; cursor: pointer; }
			button:hover { background: var(--x-dida-tint); }
			button:disabled { opacity: .55; cursor: default; }
			button.primary { background: var(--x-dida-tint); color: var(--x-dida-accent-ink); font-weight: 600; }
			button.primary:hover { border-color: var(--x-dida-accent); }
			:focus-visible { outline: 2px solid var(--x-dida-accent); outline-offset: 2px; }
			${timePillStyles}
			#timeline { width: min(640px, calc(100vw - 32px)); padding: 0; overflow: hidden; }
			#timeline[open] { display: flex; flex-direction: column; }
			#timeline [hidden] { display: none; }
			#timeline header { padding: 18px 20px 12px; border-bottom: 1px solid var(--x-dida-line); }
			#timeline h2 { margin-block-end: 4px; }
			#timeline p { margin: 0; color: var(--x-dida-muted); font-size: 12px; }
			#time-mode { display: flex; flex-wrap: wrap; gap: 3px; width: fit-content; max-width: 100%;
				min-inline-size: 0; border: 0; border-radius: 10px; padding: 3px; margin: 12px 0 0; background: var(--x-dida-soft); }
			#time-mode label { position: relative; cursor: pointer; }
			#time-mode input { position: absolute; inline-size: 1px; block-size: 1px; opacity: 0; }
			#time-mode span { display: block; border-radius: 7px; padding: 5px 10px; color: var(--x-dida-muted); white-space: nowrap; }
			#time-mode label:hover span { color: var(--x-dida-ink); }
			#time-mode input:checked + span { background: var(--x-dida-tint); color: var(--x-dida-accent-ink); font-weight: 600; }
			#time-mode input:focus-visible + span { outline: 2px solid var(--x-dida-accent); outline-offset: 1px; }
			#timeline .filters { display: flex; flex-wrap: wrap; gap: 8px 14px; margin-block-start: 9px; }
			#timeline .filters label { display: flex; align-items: center; gap: 6px; color: var(--x-dida-muted); font-size: 12px; }
			#timeline select { font: inherit; color: var(--x-dida-ink); background: var(--x-dida-soft);
				border: 1px solid transparent; border-radius: 8px; padding: 5px 8px; }
			#time-body { padding: 10px 20px; overflow: auto; min-height: 48px; }
			#time-status { padding-block-end: 5px; }
			#time-results { list-style: none; margin: 0; padding: 0; }
			#time-results li { padding: 9px 0; border-bottom: 1px solid var(--x-dida-line); }
			#time-results a { color: var(--x-dida-ink); font-weight: 550; text-decoration: none; overflow-wrap: anywhere; }
			#time-results a:hover { color: var(--x-dida-accent-ink); text-decoration: underline; }
			#time-results small { display: inline-block; margin: 0 0 0 8px; padding: 1px 7px;
				border-radius: 999px; background: var(--x-dida-soft); white-space: nowrap; }
			#time-results small[data-done] { color: var(--x-dida-accent-ink); background: var(--x-dida-tint); }
			#time-results .x-dida-task-times { margin-top: 5px; }
			#time-more { margin-block-start: 10px; }
			#timeline footer { margin: 0; padding: 10px 20px; border-top: 1px solid var(--x-dida-line); }
			#preview { position: fixed; inset: auto; margin: 0; padding: 12px 14px; width: max-content;
				max-width: min(560px, calc(100vw - 24px)); max-height: calc(100dvh - 24px);
				overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; pointer-events: none; }
			#preview::backdrop { background: transparent; pointer-events: none; }
		</style>
		<dialog aria-labelledby="heading"><h2 id="heading">滴答界面设置</h2><div id="options"></div>
		<footer><button type="button" id="time-open">任务时间视图</button><button type="button" id="reset">恢复默认</button><button type="button" id="close" class="primary">完成</button></footer></dialog>
		<dialog id="timeline" aria-labelledby="time-heading">
			<header>
				<h2 id="time-heading">任务时间视图</h2>
				<p>仅显示本机已缓存的任务，较早的已完成任务可能缺席。时间以本地时区显示。</p>
				<fieldset id="time-mode" aria-label="查看方式">
					<label><input type="radio" name="time-mode" value="created" checked><span>最近创建</span></label>
					<label><input type="radio" name="time-mode" value="modified"><span>最近修改</span></label>
					<label><input type="radio" name="time-mode" value="stale"><span>久未变动</span></label>
				</fieldset>
				<div class="filters">
					<label>天数 <select id="time-range"></select></label>
					<label id="time-scope-field">范围 <select id="time-scope"><option value="all">全部缓存</option><option value="current">当前视图</option></select></label>
				</div>
			</header>
			<div id="time-body">
				<p id="time-status" role="status"></p><ul id="time-results"></ul>
				<button type="button" id="time-more" hidden>查看更多</button>
			</div>
			<footer><button type="button" id="time-refresh">刷新</button><button type="button" id="time-close" class="primary">关闭</button></footer>
		</dialog>
		<div id="preview" role="tooltip" popover="manual"></div>
	`;
	document.documentElement.append(host);
	const dialog = ui.querySelector('dialog');
	const timeline = ui.querySelector('#timeline');
	const tooltip = ui.querySelector('#preview');
	const inputs = new Map();
	let preview = null;

	const button = document.createElement('button');
	button.id = 'x-dida-settings-button';
	button.type = 'button';
	let nativeIcon = null;
	function updateSettingsIcon() {
		const available = !!document.querySelector('symbol#setting');
		if (available === nativeIcon) return;
		nativeIcon = available;
		button.innerHTML = available
			? `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"
				fill="currentColor" aria-hidden="true" focusable="false"><use href="#setting"/></svg>`
			: '⚙️';
	}
	button.title = '滴答界面设置';
	button.setAttribute('aria-label', '滴答界面设置');

	function hidePreview() {
		clearTimeout(previewTimer);
		if (tooltip.matches(':popover-open')) tooltip.hidePopover();
		preview = null;
	}

	function editable() {
		return !!document.activeElement?.closest('input, textarea, select, [role="textbox"], [contenteditable="true"], [contenteditable=""]') ||
			[...document.querySelectorAll(`${SELECTOR.list} [contenteditable="true"], ${SELECTOR.list} [contenteditable=""]`)].some(visible);
	}

	function resetIdle() {
		clearTimeout(idleTimer);
		if (!settings.idleHabit) return;
		idleTimer = setTimeout(() => {
			if (document.hidden || dialog.open || timeline.open || editable() ||
				[...document.querySelectorAll(SELECTOR.dialog)].some(visible)) {
				resetIdle();
				return;
			}
			const link = document.querySelector('a[href="#q/all/habit"]');
			if (link && !location.hash.startsWith('#q/all/habit')) link.click();
		}, 3 * 60 * 1000);
	}

	function setSettings(next) {
		// Save first: a storage failure must not leave a silently nonpersistent UI.
		GM_setValue(STORAGE_KEY, next);
		if (next.foldCompleted !== settings.foldCompleted) foldedView = null;
		settings = { ...next };
		for (const [key, input] of inputs) input.checked = settings[key];
		hidePreview();
		resetIdle();
		scan();
	}

	for (const [key, label, description] of OPTIONS) {
		const row = document.createElement('label');
		const input = document.createElement('input');
		input.type = 'checkbox';
		input.name = key;
		input.checked = settings[key];
		const text = document.createElement('span');
		text.textContent = label;
		const note = document.createElement('small');
		note.textContent = description;
		text.append(note);
		row.append(input, text);
		ui.querySelector('#options').append(row);
		inputs.set(key, input);
		listen(input, 'change', () => {
			try { setSettings({ ...settings, [key]: input.checked }); }
			catch (error) { input.checked = settings[key]; console.error('[X Dida365] 设置保存失败', error); }
		});
	}
	const showSettings = () => {
		hidePreview();
		if (!dialog.open && !timeline.open) dialog.showModal();
	};
	listen(button, 'click', event => { event.stopPropagation(); showSettings(); });
	listen(ui.querySelector('#close'), 'click', () => dialog.close());
	listen(ui.querySelector('#reset'), 'click', () => setSettings({ ...defaults }));
	for (const panel of [dialog, timeline]) listen(panel, 'keydown', event => event.stopPropagation());
	listen(dialog, 'click', event => {
		if (event.target !== dialog) return;
		const rect = dialog.getBoundingClientRect();
		if (event.clientX < rect.left || event.clientX > rect.right ||
			event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
	});
	GM_registerMenuCommand('滴答界面设置', showSettings);

	function route() {
		const parts = location.hash.slice(1).split('/');
		const view = parts.slice(0, 3).join('/');
		let tag = '';
		if (parts[0] === 't') {
			try {
				const encoded = parts[1].replace(/-/g, '+').replace(/_/g, '/');
				tag = normalize(new TextDecoder('utf-8', { fatal: true }).decode(
					Uint8Array.from(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=')), c => c.charCodeAt(0))));
			} catch { /* Unknown routes retain their source information. */ }
		}
		return { type: parts[0], project: parts[1], tag, view, task: parts[2] === 'tasks' ? parts[3] : null };
	}

	// Dida's timestamps include offsets such as +0000. Require an explicit offset.
	function parseTaskTime(value) {
		if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:?\d\d)$/i.test(value)) return null;
		const time = Date.parse(value);
		return Number.isFinite(time) ? time : null;
	}

	function readTaskCache(id) {
		return new Promise((resolve, reject) => {
			const open = indexedDB.open('localdatabase');
			open.onupgradeneeded = () => open.transaction.abort();
			open.onerror = () => reject(open.error);
			open.onsuccess = () => {
				const db = open.result;
				try {
					const tx = db.transaction('tasks', 'readonly');
					const store = tx.objectStore('tasks');
					const tasks = [];
					const collect = (key, record) => {
						if (typeof key !== 'string' || record?.id !== key || record.deleted) return;
						const times = { created: parseTaskTime(record.createdTime), modified: parseTaskTime(record.modifiedTime) };
						if (id != null) { tasks.push(times); return; }
						if (typeof record.projectId !== 'string' || !record.projectId || ![0, 2].includes(record.status)) return;
						tasks.push({ ...times, id: key, project: record.projectId, status: record.status,
							title: typeof record.title === 'string' ? record.title : '',
							tags: Array.isArray(record.tags) ? record.tags.filter(tag => typeof tag === 'string') : [] });
					};
					const request = id == null ? store.openCursor() : store.get(id);
					request.onsuccess = () => {
						if (id != null) { collect(id, request.result); return; }
						const cursor = request.result;
						if (!cursor) return;
						collect(cursor.primaryKey, cursor.value);
						cursor.continue();
					};
					tx.oncomplete = () => resolve(id == null ? tasks : tasks[0] ?? null);
					tx.onabort = () => reject(tx.error);
				} catch (error) {
					reject(error);
				} finally {
					// Existing transactions can finish while the connection closes.
					db.close();
				}
			};
		});
	}

	const dateFormat = new Intl.DateTimeFormat('sv-SE', {
		year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
	});
	const timeFields = [['created', '创建'], ['modified', '最后修改']];
	const hasTaskTimes = task => !!task && (task.created != null || task.modified != null);
	function taskTimes(task, placeholder) {
		const block = document.createElement('div');
		block.className = 'x-dida-task-times';
		if (!hasTaskTimes(task)) { block.textContent = placeholder; return block; }
		for (const [key, label] of timeFields) {
			const value = task[key];
			if (value == null) continue;
			const field = document.createElement('span');
			field.className = 'x-dida-time-pill';
			field.dataset.timeKind = key;
			const caption = document.createElement('span');
			caption.className = 'x-dida-time-label';
			caption.textContent = label;
			const time = document.createElement('time');
			time.dateTime = new Date(value).toISOString();
			time.textContent = dateFormat.format(value);
			field.append(caption, ' ', time);
			block.append(field);
		}
		return block;
	}

	let detail = null;
	let detailTimer;
	function syncTaskDetail(context) {
		const anchor = settings.taskTimestamps && context.task && document.querySelector(SELECTOR.detailCaption);
		if (detail && (detail.id !== context.task || detail.anchor !== anchor)) {
			clearTimeout(detailTimer);
			detail.block.remove();
			detail = null;
		}
		if (!anchor) return;
		if (detail) {
			if (detail.block.previousElementSibling !== anchor) anchor.after(detail.block);
			return;
		}
		const block = taskTimes(null, '载入任务时间…');
		block.id = 'x-dida-detail-times';
		detail = { id: context.task, anchor, block, pending: false };
		anchor.after(block);
		refreshTaskDetail();
	}

	async function refreshTaskDetail() {
		clearTimeout(detailTimer);
		const current = detail;
		if (!current || current.pending || document.hidden) return;
		current.pending = true;
		const times = await readTaskCache(current.id).catch(() => null);
		current.pending = false;
		if (detail !== current || route().task !== current.id || !current.anchor.isConnected || document.hidden) return;
		if (current.times?.created !== times?.created || current.times?.modified !== times?.modified || !current.loaded) {
			const next = taskTimes(times, '本地暂无时间记录');
			current.block.replaceChildren(...next.childNodes);
			current.times = times;
			current.loaded = true;
		}
		detailTimer = setTimeout(refreshTaskDetail, 5000);
	}

	const timeMode = ui.querySelector('#time-mode');
	const timeRange = ui.querySelector('#time-range');
	const timeScope = ui.querySelector('#time-scope');
	const timeBody = ui.querySelector('#time-body');
	const timeStatus = ui.querySelector('#time-status');
	const timeResults = ui.querySelector('#time-results');
	const timeRefresh = ui.querySelector('#time-refresh');
	const timeMore = ui.querySelector('#time-more');
	const pageSize = 50;
	let timeLimit = pageSize;
	let timeContext;
	let timeTasks;
	let timeRequest = 0;
	const selectedTimeMode = () => timeMode.querySelector(':checked').value;

	function projectRoute(project) {
		return /^inbox\d+$/.test(project) ? 'inbox' : project;
	}

	function updateTimeRanges() {
		const stale = selectedTimeMode() === 'stale';
		const old = Number(timeRange.value || '30');
		const choices = [7, 30, 90, ...(stale ? [] : [0])];
		timeRange.replaceChildren(...choices.map(days => new Option(
			days ? `${stale ? '至少' : '最近'} ${days} 天` : '不限时间', days)));
		timeRange.value = String(choices.includes(old) ? old : 30);
	}

	function renderTimeView() {
		if (!timeTasks) return;
		const mode = selectedTimeMode();
		const stale = mode === 'stale';
		const field = mode === 'created' ? 'created' : 'modified';
		const days = Number(timeRange.value);
		const cutoff = Date.now() - days * 86_400_000;
		const matches = timeTasks.filter(task => {
			if (timeScope.value === 'current') {
				if (timeContext.type === 't' && !task.tags.some(tag => normalize(tag) === timeContext.tag)) return false;
				if (timeContext.type === 'p' && projectRoute(task.project) !== timeContext.project) return false;
			}
			const time = task[field];
			return time != null && (stale ? task.status === 0 && time <= cutoff : !days || time >= cutoff);
		}).sort((a, b) => (stale ? a[field] - b[field] : b[field] - a[field]) || a.id.localeCompare(b.id));
		const count = Math.min(timeLimit, matches.length);
		timeStatus.textContent = matches.length ? `显示 ${count} / ${matches.length} 条` : '没有符合条件的缓存任务。';
		const rows = matches.slice(0, count).map(task => {
			const row = document.createElement('li');
			const link = document.createElement('a');
			link.href = `#p/${encodeURIComponent(projectRoute(task.project))}/tasks/${encodeURIComponent(task.id)}`;
			link.textContent = task.title.trim() || '（无标题）';
			const status = document.createElement('small');
			status.textContent = task.status === 2 ? '已完成' : '未完成';
			status.toggleAttribute('data-done', task.status === 2);
			row.append(link, status, taskTimes(task, '本地暂无时间记录'));
			return row;
		});
		timeResults.replaceChildren(...rows);
		timeMore.hidden = count === matches.length;
	}

	async function refreshTimeView() {
		const request = ++timeRequest;
		timeTasks = null;
		timeLimit = pageSize;
		timeBody.scrollTop = 0;
		timeResults.replaceChildren();
		timeMore.hidden = true;
		if (!document.querySelector('#tl-bar-user')) {
			timeStatus.textContent = '打开已登录的滴答任务页面后再刷新。';
			return;
		}
		timeStatus.textContent = '正在读取本地任务…';
		timeRefresh.disabled = true;
		const tasks = await readTaskCache().catch(() => null);
		if (!timeline.open || request !== timeRequest) return;
		timeRefresh.disabled = false;
		if (!tasks) {
			timeStatus.textContent = '暂时无法读取本地任务缓存。';
			return;
		}
		if (!document.querySelector('#tl-bar-user')) { timeline.close(); return; }
		timeTasks = tasks;
		renderTimeView();
	}

	function showTimeView() {
		if (timeline.open) return;
		hidePreview();
		if (dialog.open) dialog.close();
		timeContext = route();
		const inTag = timeContext.type === 't' && timeContext.tag;
		const inProject = timeContext.type === 'p' && timeContext.project;
		ui.querySelector('#time-scope-field').hidden = !(inTag || inProject);
		timeScope.value = 'all';
		timeScope.options[1].textContent = inTag ? '当前标签' : '当前清单';
		timeMode.querySelector('[value="created"]').checked = true;
		updateTimeRanges();
		timeRange.value = '30';
		timeRefresh.disabled = false;
		timeline.showModal();
		refreshTimeView();
	}
	listen(ui.querySelector('#time-open'), 'click', showTimeView);
	listen(ui.querySelector('#time-close'), 'click', () => timeline.close());
	listen(timeline, 'close', () => {
		if (timeline.open) return;
		timeRequest++;
		timeTasks = null;
		timeResults.replaceChildren();
	});
	for (const select of [timeMode, timeRange, timeScope]) listen(select, 'change', () => {
		if (select === timeMode) updateTimeRanges();
		timeLimit = pageSize;
		timeBody.scrollTop = 0;
		renderTimeView();
	});
	listen(timeResults, 'click', event => {
		if (event.target.closest('a') && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) timeline.close();
	});
	listen(timeRefresh, 'click', refreshTimeView);
	listen(timeMore, 'click', () => { timeLimit += pageSize; renderTimeView(); });
	GM_registerMenuCommand('任务时间视图', showTimeView);

	function collectSources(list, context, next) {
		for (const row of list.querySelectorAll(SELECTOR.row)) {
			const project = row.querySelector('a[projectid]')?.getAttribute('projectid');
			for (const source of row.querySelectorAll(SELECTOR.source)) {
				const name = source.querySelector('.project-name')?.textContent.trim();
				if (name === '收集箱' || /^inbox\d+$/.test(project || '') ||
					(context.type === 'p' && context.project === project)) next.add(source);
			}
			if (context.type !== 't' || !context.tag) continue;
			for (const tag of row.querySelectorAll(SELECTOR.tag)) {
				if (normalize(tag.textContent) !== context.tag) continue;
				const tagList = tag.closest('.tag-list');
				if (!tagList) continue;
				let wrapper = tag;
				while (wrapper.parentElement !== tagList) wrapper = wrapper.parentElement;
				next.add(wrapper);
				if ([...tagList.children].every(child => next.has(child))) next.add(tagList);
			}
		}
	}

	function collectPromotions(next) {
		for (const upgrade of document.querySelectorAll(SELECTOR.upgrade)) {
			next.add(upgrade);
			const footer = upgrade.closest('#left-bottom-view');
			if (footer && [...footer.querySelectorAll('a, button')].every(node => node === upgrade)) next.add(footer);
		}
		for (const upgrade of document.querySelectorAll('#root button')) {
			if (!/^(立即升级|立即开通|Upgrade now)$/i.test(upgrade.textContent.trim())) continue;
			const banner = upgrade.parentElement;
			if (!banner.closest(SELECTOR.dialog) && banner.textContent.length < 120 &&
				/高级会员专享功能|Premium feature/i.test(banner.textContent) &&
				banner.querySelector('.icon-v1_Premium') && !banner.querySelector('input, textarea')) next.add(banner);
		}
		for (const popup of document.querySelectorAll(SELECTOR.marketing)) {
			if (!visible(popup)) {
				protectedPopups.delete(popup);
				dismissedPopups.delete(popup);
				continue;
			}
			if (protectedPopups.has(popup) || dismissedPopups.has(popup)) continue;
			// Preserve dialogs opened intentionally; dismiss only a known, passive upsell.
			if (performance.now() - lastInteraction < 30_000 || editable() ||
				!/^(升级到高级会员|Upgrade to Premium)$/i.test(popup.querySelector('h2')?.textContent.trim() || '')) {
				protectedPopups.add(popup);
				continue;
			}
			const close = popup.querySelector('.popup-close.close');
			if (close) { dismissedPopups.add(popup); close.click(); }
		}
	}

	function scan() {
		// Dida defines most of its theme tokens on the body after document-start.
		if (document.body && host.parentNode !== document.body) document.body.append(host);
		const context = route();
		if (currentView !== context.view) {
			currentView = context.view;
			foldedView = null;
			hidePreview();
		}
		const next = new Set();
		const list = document.querySelector(SELECTOR.list);
		if (settings.deduplicate && list) {
			collectSources(list, context, next);
			const heading = document.querySelector('#project-name-bar .tl-des')?.textContent;
			const displayName = text => normalize(text).replace(/\s/g, '');
			if (context.type === 't' && context.tag && heading && displayName(heading) !== displayName(context.tag)) {
				// Hash changes can precede React's commit. Keep the outgoing tag hidden until its title changes.
				if (renderedContext) collectSources(list, renderedContext, next);
			} else {
				renderedContext = context;
			}
		}
		if (settings.promotions) collectPromotions(next);
		for (const node of hidden) if (!next.has(node)) node.removeAttribute(HIDDEN);
		for (const node of next) if (!node.hasAttribute(HIDDEN)) node.setAttribute(HIDDEN, '');
		hidden = next;
		document.documentElement.toggleAttribute('data-x-dida-system-font', settings.systemFont);
		document.documentElement.toggleAttribute('data-x-dida-deduplicate', settings.deduplicate);
		document.documentElement.toggleAttribute('data-x-dida-promotions', settings.promotions);
		updateSettingsIcon();
		const actionGroup = document.querySelector('#tl-bar-action')?.parentElement;
		// The more-menu has its own block wrapper; keep our button in the outer flex row.
		if (actionGroup && button.nextSibling !== actionGroup) actionGroup.before(button);
		syncTaskDetail(context);
		if (preview && !samePreviewTask(preview)) hidePreview();
		if (timeline.open && timeTasks && !document.querySelector('#tl-bar-user')) timeline.close();
		if (settings.foldCompleted && list && foldedView !== context.view) {
			const completed = [...list.querySelectorAll(SELECTOR.group)].find(group =>
				/^(已完成|Completed)$/i.test(group.querySelector('.section-title')?.textContent.trim() || ''));
			if (completed) {
				foldedView = context.view;
				if (completed.classList.contains('open')) completed.querySelector('.collapse-icon')?.click();
			}
		}
	}

	function samePreviewTask({ target, id, text }) {
		return target.isConnected && target.textContent.trim() === text &&
			target.closest(SELECTOR.row)?.getAttribute('taskid') === id;
	}
	function showPreview(target) {
		if (!settings.preview || dialog.open || timeline.open || !target?.isConnected || editable()) return;
		const text = target.textContent.trim();
		if (!text) return;
		const rect = target.getBoundingClientRect();
		const range = document.createRange();
		range.selectNodeContents(target);
		if (target.scrollWidth <= target.clientWidth + 1 && range.getBoundingClientRect().width <= rect.width + 1) return;
		preview = { target, id: target.closest(SELECTOR.row)?.getAttribute('taskid'), text };
		tooltip.textContent = text;
		if (!tooltip.matches(':popover-open')) tooltip.showPopover();
		const box = tooltip.getBoundingClientRect();
		tooltip.style.left = `${Math.max(12, Math.min(rect.left, innerWidth - box.width - 12))}px`;
		tooltip.style.top = `${Math.max(12, Math.min(rect.bottom + 6, innerHeight - box.height - 12))}px`;
	}
	listen(document, 'pointerover', event => {
		const target = event.target.closest?.(`${SELECTOR.list} ${SELECTOR.title}`);
		if (!target || target.contains(event.relatedTarget)) return;
		hidePreview();
		previewTimer = setTimeout(() => showPreview(target), 450);
	});
	listen(document, 'pointerout', event => {
		const target = event.target.closest?.(`${SELECTOR.list} ${SELECTOR.title}`);
		if (target && !target.contains(event.relatedTarget)) hidePreview();
	});
	listen(document, 'focusin', event => {
		hidePreview();
		const row = event.target.closest?.(`${SELECTOR.list} ${SELECTOR.row}`);
		if (event.target.matches?.('.l-task') || event.target.closest?.('.title')) showPreview(row?.querySelector(SELECTOR.title));
	});
	listen(document, 'focusout', hidePreview);
	listen(document, 'pointerdown', hidePreview, { capture: true });
	listen(document, 'dragstart', hidePreview, { capture: true });
	listen(document, 'scroll', hidePreview, { capture: true, passive: true });
	listen(window, 'resize', hidePreview);
	listen(document, 'keydown', event => { if (event.key === 'Escape') hidePreview(); }, { capture: true });
	for (const type of ['pointermove', 'pointerdown', 'click', 'keydown', 'input', 'scroll']) {
		listen(document, type, event => {
			if (!event.isTrusted) return;
			// Pointer motion is idle activity, but does not imply intent to open a paywall.
			if (type === 'pointerdown' || type === 'click' || type === 'keydown') lastInteraction = performance.now();
			resetIdle();
		}, { capture: true, passive: true });
	}
	listen(document, 'visibilitychange', () => {
		resetIdle();
		refreshTaskDetail();
		if (document.hidden) hidePreview();
	});
	listen(window, 'hashchange', () => { hidePreview(); resetIdle(); scan(); });
	listen(window, 'load', syncPwaThemeColor, { once: true });
	const observer = new MutationObserver(records => {
		if (records.some(({ target, type, attributeName }) =>
			(type === 'childList' && (target === document.head || target === document.documentElement)) ||
			(target === document.body && (attributeName === 'data-theme' || attributeName === 'style')) ||
			(target === themeMeta && attributeName === 'content'))) syncPwaThemeColor();
		// MutationObserver batches updates before rendering; another timer would expose unstyled labels.
		if (records.some(record => record.target !== themeMeta && !host.contains(record.target) && !button.contains(record.target) &&
			!detail?.block.contains(record.target))) scan();
	});
	observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true,
		attributes: true, attributeFilter: ['class', 'style', 'aria-expanded', 'projectid', 'taskid', 'data-theme', 'content'] });
	syncPwaThemeColor();
	scan();
	resetIdle();

	// Returning disposal also lets a temporary browser preview leave no observers or timers behind.
	return () => {
		observer.disconnect();
		controller.abort();
		clearTimeout(idleTimer);
		clearTimeout(detailTimer);
		detail?.block.remove();
		detail = null;
		timeRequest++;
		timeTasks = null;
		hidePreview();
		dialog.close();
		timeline.close();
		for (const node of hidden) node.removeAttribute(HIDDEN);
		document.documentElement.removeAttribute('data-x-dida-system-font');
		document.documentElement.removeAttribute('data-x-dida-deduplicate');
		document.documentElement.removeAttribute('data-x-dida-promotions');
		button.remove();
		host.remove();
		style.remove();
		if (originalThemeColor === undefined) themeMeta?.remove();
		else if (originalThemeColor === null) themeMeta.removeAttribute('content');
		else themeMeta.content = originalThemeColor;
	};
})();
