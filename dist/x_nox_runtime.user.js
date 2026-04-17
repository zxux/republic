// ==UserScript==
// Last modified: Friday, December 25, 2026 at 15:21:09 UTC+08:00
// @name         X Nox Runtime
// @namespace    dotfiles/x-nox-runtime
// @version      1.0.15
// @description  Site tweaks, Linear, Dida365 tools and Shopee workflows
// @description:zh-CN  Linear 侧栏、滴答清单增强、Shopee 工作自动化与网站界面优化
// @author       X
// @icon         https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Milky%20way/3D/milky_way_3d.png
// @homepageURL  https://github.com/zxux/republic/tree/main/dist
// @match        https://*.tradingview.com/chart/*
// @match        *://kp.m-team.cc/*
// @match        *://*.notion.so/*
// @match        *://*.chatgpt.com/*
// @match        https://claude.ai/*
// @match        https://gemini.google.com/*
// @match        https://confluence.shopee.io/*
// @match        https://jira.shopee.io/login.jsp*
// @match        https://*.seatalkweb.com/*
// @match        https://accounts.google.com/*
// @match        https://linear.app/*
// @match        https://dida365.com/webapp
// @match        https://dida365.com/webapp/*
// @run-at       document-start
// @grant        unsafeWindow
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @updateURL    https://raw.githubusercontent.com/zxux/republic/main/dist/x_nox_runtime.user.js
// @downloadURL  https://raw.githubusercontent.com/zxux/republic/main/dist/x_nox_runtime.user.js
// ==/UserScript==

;
// --- Module: x_common.js ---
// Last modified: Wednesday, December 16, 2026 at 09:59:39 UTC+08:00
function log(message) {
	console.log("[x.common] " + message);
}

const X = {
	get platform() {
		const platform = navigator.userAgentData?.platform || navigator.platform || '';
		if (/^Mac/i.test(platform)) return 'macOS';
		if (/^Win/i.test(platform)) return 'Windows';
		return platform.split(/\s+/)[0];
	},
	get isWeekend() {
		const day = new Date().getDay();
		return day === 0 || day === 6;
	}
};

let activeToast;

function showToast(message) {
	if (!activeToast?.host.isConnected) {
		const host = document.createElement('div');
		host.style.cssText = 'all: initial !important; position: fixed !important; inset: auto 0 24px !important; z-index: 2147483647 !important; pointer-events: none !important;';
		const root = host.attachShadow({ mode: 'closed' });
		const style = document.createElement('style');
		style.textContent = `
			div {
				box-sizing: border-box; width: fit-content; max-width: min(480px, 90vw);
				margin: auto; padding: 9px 15px; border-radius: 12px;
				font: 500 14px/1.45 system-ui, sans-serif; overflow-wrap: anywhere;
				background: #fafafa; color: #202020; border: 1px solid #0002;
				box-shadow: 0 3px 14px #0002; transition: opacity 150ms;
			}
			@media (prefers-color-scheme: dark) {
				div { background: #292929; color: #fafafa; border-color: #fff2; }
			}
			@media (prefers-reduced-motion: reduce) { div { transition: none; } }
		`;
		const label = document.createElement('div');
		label.setAttribute('role', 'status');
		label.style.opacity = '0';
		root.append(style, label);
		(document.body || document.documentElement).append(host);
		activeToast = { host, label };
	}
	const toast = activeToast;
	clearTimeout(toast.fade);
	clearTimeout(toast.remove);
	toast.label.textContent = message;
	requestAnimationFrame(() => { toast.label.style.opacity = '1'; });
	toast.fade = setTimeout(() => { toast.label.style.opacity = '0'; }, 2000);
	toast.remove = setTimeout(() => {
		toast.host.remove();
		if (activeToast === toast) activeToast = null;
	}, 2160);
}

function hideSelector(selector) {
	document.querySelectorAll(selector).forEach(el => {
		el.style.display = 'none';
	});
}

// ── Theme Color (PWA) ────────────────────────────────────

function changeThemeColor(color) {
	let meta = document.querySelector('meta[name="theme-color"]');
	if (meta) {
		meta.setAttribute('content', color);
	} else {
		meta = document.createElement('meta');
		meta.setAttribute('name', 'theme-color');
		meta.setAttribute('content', color);
		document.head.appendChild(meta);
	}
}

function onRootReady(callback) {
	if (document.documentElement) return callback();
	const observer = new MutationObserver(() => {
		if (!document.documentElement) return;
		observer.disconnect();
		callback();
	});
	observer.observe(document, { childList: true });
}

function onReady(callback) {
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', callback, { once: true });
	} else {
		callback();
	}
}

;
// --- Module: x_title_bar.js ---
// Last modified: Thursday, December 24, 2026 at 18:10:34 UTC+08:00
function registerTitleBar(site, defaults, isDark, apply = changeThemeColor) {
	if (window.top !== window.self) return () => {};
	const key = 'title-bar.' + site;
	const valid = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
	const read = () => GM_getValue(key, {}) || {};
	let saved = read();
	let draft;
	let host;

	function color(mode) {
		const value = (draft || saved)[mode];
		if (valid(value)) return value;
		const fallback = defaults[mode];
		return typeof fallback === 'function' ? fallback() : fallback;
	}

	function sync() {
		apply(color(isDark() ? 'dark' : 'light'));
	}

	function show() {
		if (host) return;
		saved = read();
		draft = { ...saved };
		host = document.createElement('div');
		const root = host.attachShadow({ mode: 'closed' });
		function add(parent, tag, text = '') {
			const el = document.createElement(tag);
			el.textContent = text;
			parent.append(el);
			return el;
		}
		add(root, 'style', `
			:host { all: initial }
			dialog { color-scheme: light dark; color: CanvasText; background: light-dark(#fafafa,#28282b);
				font: 14px/1.4 -apple-system,system-ui,sans-serif; width: min(340px,80vw); padding: 20px;
				border: 1px solid #8884; border-radius: 18px; box-shadow: 0 16px 60px #0003 }
			dialog::backdrop { background: #0003 }
			h2 { font-size: 17px; margin: 0 }
			p { margin: 2px 0 16px; opacity: .65; overflow-wrap: anywhere }
			button,input { font: inherit; color: inherit; background: #8881; border: 1px solid #8883;
				border-radius: 7px; padding: 5px 10px; min-width: 0 }
			button,input[type=color] { cursor: pointer }
			button:hover { background: #8883 }
			button:disabled { opacity: .5; cursor: default }
			header,footer,section { display: flex; align-items: center; gap: 8px; margin-top: 10px }
			header { margin: 0; justify-content: space-between }
			header button, section button, footer button:first-child { background: transparent; border: 0; padding: 4px }
			header button { font-size: 19px; line-height: 1 }
			label { flex: 1 }
			input[type=color] { width: 38px; height: 32px; padding: 1px 3px }
			input[type=text] { width: 9ch; font: 14px/1.4 ui-monospace,monospace }
			input:invalid { border-color: #e45650 }
			footer { flex-wrap: wrap; border-top: 1px solid #8883; padding-top: 14px; margin-top: 18px }
			footer button:first-child { margin-right: auto; font-size: 13px }
			footer button:last-child { color: white; background: #0669da; padding-inline: 16px }
		`);
		const dialog = add(root, 'dialog');
		dialog.setAttribute('aria-labelledby', 'title');
		const header = add(dialog, 'header');
		add(header, 'h2', 'Title Bar Color').id = 'title';
		const close = add(header, 'button', '×');
		close.setAttribute('aria-label', 'Cancel');
		add(dialog, 'p', location.hostname);
		const rows = add(dialog, 'div');
		const footer = add(dialog, 'footer');
		const reset = add(footer, 'button', 'Reset to defaults');
		const cancel = add(footer, 'button', 'Cancel');
		const save = add(footer, 'button', 'Save');
		const error = add(dialog, 'div');
		error.setAttribute('role', 'alert');

		// Normalize computed CSS colors (including rgb values) for the native picker.
		const context = document.createElement('canvas').getContext('2d');
		const resets = ['light', 'dark'].map(mode => {
			const row = add(rows, 'section');
			const name = mode === 'light' ? 'Light' : 'Dark';
			add(row, 'label', name).htmlFor = mode;
			const picker = add(row, 'input');
			picker.type = 'color';
			picker.setAttribute('aria-label', name + ' color');
			const hex = add(row, 'input');
			hex.type = 'text';
			hex.id = mode;
			hex.required = true;
			hex.pattern = '#[0-9a-fA-F]{6}';
			hex.spellcheck = false;
			const restore = add(row, 'button', 'Reset');
			restore.setAttribute('aria-label', 'Reset ' + name);
			function render() {
				context.fillStyle = color(mode);
				picker.value = context.fillStyle;
				hex.value = picker.value.toUpperCase();
				save.disabled = !!rows.querySelector(':invalid');
			}
			hex.oninput = () => {
				save.disabled = !!rows.querySelector(':invalid');
				if (!valid(hex.value)) return;
				draft[mode] = picker.value = hex.value;
				sync();
			};
			picker.oninput = () => {
				hex.value = picker.value.toUpperCase();
				hex.oninput();
			};
			render();
			return restore.onclick = () => {
				delete draft[mode];
				render();
				sync();
			};
		});
		reset.onclick = () => resets.forEach(restore => restore());
		save.onclick = () => {
			try {
				GM_setValue(key, draft);
				saved = draft;
				dialog.close();
			} catch {
				error.textContent = 'Could not save colors. Please try again.';
			}
		};
		close.onclick = cancel.onclick = () => dialog.close();
		dialog.onclose = () => {
			host.remove();
			host = draft = null;
			sync();
		};
		document.body.append(host);
		dialog.showModal();
	}

	GM_registerMenuCommand('Title Bar Color…', show);
	return sync;
}

;
// --- Module: x_site_tweaks.js ---
// Last modified: Friday, December 25, 2026 at 15:20:45 UTC+08:00
function handleSiteTweaks() {
	function handleMTeam() {
		GM_addStyle('.ant-modal-mask, .ant-modal-wrap { display: none !important; }');

		function checkPage() {
			if (!X.isWeekend && /usercp/.test(location.pathname + location.hash)) {
				location.replace('https://www.notion.so');
			}
		}

		checkPage();
		window.addEventListener('pageshow', checkPage);
		document.addEventListener('visibilitychange', () => {
			if (!document.hidden) checkPage();
		});
		if (window.navigation) {
			window.navigation.addEventListener('currententrychange', checkPage);
		} else {
			window.addEventListener('popstate', checkPage);
			window.addEventListener('hashchange', checkPage);
		}
	}

	function handleNotion() {
		const system = window.matchMedia('(prefers-color-scheme: dark)');
		const updateTheme = registerTitleBar('notion', { light: '#DDE3E9', dark: '#DDE3E9' },
			() => document.body.classList.contains('dark') ||
				(!document.body.classList.contains('light') && system.matches));
		updateTheme();
		system.addEventListener('change', updateTheme);
		new MutationObserver(updateTheme).observe(document.body, { attributeFilter: ['class'] });
		GM_addStyle('#scroll-properties { display: none !important; }');

		// This class is generic. Only hide the first match’s container.
		let banner;
		function hideBanner(node) {
			if (node.nodeType !== 1 || location.pathname === '/') return;
			const selector = '.autolayout-fill-width';
			const match = node.matches(selector) ? node : node.querySelector(selector);
			if (!match) return;
			banner = match.parentElement?.parentElement;
			if (banner && banner !== document.body && banner !== document.documentElement) {
				banner.style.display = 'none';
			}
		}
		hideBanner(document.body);
		new MutationObserver(records => {
			for (const record of records) {
				for (const node of record.addedNodes) {
					if (banner?.isConnected) return;
					hideBanner(node);
				}
			}
		}).observe(document.body, { childList: true, subtree: true });

		if (X.platform !== 'macOS') return;
		function updateTitle() {
			if (location.pathname !== '/' && document.title && !document.title.startsWith('Playground - ')) {
				document.title = 'Playground - ' + document.title;
			}
		}
		updateTitle();
		new MutationObserver(updateTitle).observe(document.head, {
			childList: true, characterData: true, subtree: true,
		});
	}

	function handleChatGPT() {
		const system = window.matchMedia('(prefers-color-scheme: dark)');
		const root = document.documentElement;
		const updateTheme = registerTitleBar('chatgpt', { light: '#EDF3FA', dark: '#204D43' },
			() => root.classList.contains('dark') ||
				(!root.classList.contains('light') && system.matches));
		updateTheme();
		system.addEventListener('change', updateTheme);
		new MutationObserver(updateTheme).observe(root, { attributeFilter: ['class'] });
	}

	function handleChatTitleBar(site, defaults) {
		if (window.top !== window.self) return;
		const root = document.documentElement;
		const system = window.matchMedia('(prefers-color-scheme: dark)');
		function isDark() {
			for (const el of [root, document.body]) {
				if (el.matches('[data-mode="dark"], .dark-theme')) return true;
				if (el.matches('[data-mode="light"], .light-theme')) return false;
			}
			return system.matches;
		}

		// Keep the first theme-color ahead of site-managed light/dark tags.
		const meta = document.createElement('meta');
		meta.name = 'theme-color';
		const sync = registerTitleBar(site, defaults, isDark, color => {
			if (meta.content !== color) meta.content = color;
			if (document.head.querySelector('meta[name="theme-color"]') !== meta) {
				document.head.prepend(meta);
			}
		});
		sync();
		system.addEventListener('change', sync);
		const observer = new MutationObserver(sync);
		for (const el of [root, document.body]) {
			observer.observe(el, { attributeFilter: ['class', 'data-mode'] });
		}
		observer.observe(document.head, { childList: true });
	}

	const { hostname } = location;
	if (hostname === 'kp.m-team.cc') handleMTeam();
	else if (/(^|\.)notion\.so$/.test(hostname)) handleNotion();
	else if (/(^|\.)chatgpt\.com$/.test(hostname)) handleChatGPT();
	else if (hostname === 'claude.ai') handleChatTitleBar('claude', { light: '#FAF9F5', dark: '#262624' });
	else if (hostname === 'gemini.google.com') handleChatTitleBar('gemini', { light: '#FFFFFF', dark: '#131314' });
}

function handleTradingView() {
	if (window.top !== window.self || !location.pathname.startsWith('/chart/')) return;

	GM_addStyle(`
		.widgetbar-tabs [data-name="right-toolbar"]:has(> [data-name="object_tree"])
			> :not([data-name="base"], [data-name="alerts"], [data-name="object_tree"]),
		.layout__area--topleft [class*="badge-" i],
		.layout__area--topleft [class*="counter-" i],
		.layout__area--topleft [data-nox-unread],
		.layout__area--top [class*="desktopUpgrade-"],
		.layout__area--top [data-qa-id~="upgrade-button"],
		.layout__area--top a[href*="/gopro/"],
		[data-name="upgrade-banner"], [data-name="trial-banner"],
		[data-name="ad-banner"], .tv-ads, .tv-ads__container {
			display: none !important;
		}
	`);

	// TradingView also renders the count as an unlabelled sibling of the profile button.
	function watchUnreadCount() {
		const corner = document.querySelector('.layout__area--topleft');
		if (!corner) return;
		function update() {
			for (const el of corner.querySelectorAll('div, span, sup')) {
				if (el.children.length || el.matches('[role="button"]')) continue;
				el.toggleAttribute('data-nox-unread', /^\d+\+?$/.test(el.textContent.trim()));
			}
		}
		new MutationObserver(update).observe(corner, { childList: true, subtree: true, characterData: true });
		update();
	}

	function addYearRanges() {
		const bar = document.querySelector('.chart-controls-bar');
		if (!bar) return false;
		const year = 'button[data-name="date-range-tab-12M"]';
		let busy = false;

		// Older installations without page access can still use Go to → Custom range.
		async function customRange(years) {
			const go = bar.querySelector('[data-name="go-to-date"]');
			if (!go || document.querySelector('[data-name="go-to-date-dialog"]')) throw Error('Go to unavailable');
			const waitFor = async selector => {
				for (let i = 0; i < 40; i++) {
					const el = document.querySelector('[data-name="go-to-date-dialog"] ' + selector);
					if (el) return el;
					await new Promise(resolve => setTimeout(resolve, 50));
				}
				throw Error(selector);
			};
			bar.querySelector(year).click();
			go.click();
			(await waitFor('#CustomRange')).click();
			const start = await waitFor('input[name="start-date-range"]');
			const end = await waitFor('input[name="end-date-range"]');
			const date = new Date();
			const until = date.toISOString().slice(0, 10);
			const month = date.getUTCMonth();
			date.setUTCFullYear(date.getUTCFullYear() - years);
			if (date.getUTCMonth() !== month) date.setUTCDate(0);
			const from = date.toISOString().slice(0, 10);
			for (const [input, value] of [[end, until], [start, from]]) {
				input.focus();
				Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
				input.dispatchEvent(new Event('input', { bubbles: true }));
				input.blur();
			}
			const submit = await waitFor('[data-name="submit-button"]');
			if (start.value !== from || end.value !== until || submit.disabled) throw Error('Invalid dates');
			submit.click();
		}

		async function select(years) {
			if (busy) return;
			busy = true;
			try {
				const page = typeof unsafeWindow === 'undefined' ? window : unsafeWindow;
				const chart = page.TradingViewApi?.activeChart?.();
				const range = { value: years * 12 + 'M', type: 'period-back' };
				if (chart?.setTimeFrame) chart.setTimeFrame({ val: range, res: '1D' });
				else await customRange(years);
			} catch (error) {
				console.warn('[Nox] TradingView range', error);
				showToast('无法切换时间范围，请使用 Go to → Custom range');
			} finally {
				busy = false;
			}
		}

		function mount() {
			const source = bar.querySelector(year);
			const five = bar.querySelector('[data-name="date-range-tab-60M"]');
			if (!source || !five || five.parentElement !== source.parentElement) return;
			for (const years of [2, 3]) {
				if (bar.querySelector('[data-nox-years="' + years + '"]')) continue;
				const button = source.cloneNode(true);
				button.removeAttribute('data-name');
				button.dataset.noxYears = years;
				button.dataset.tooltip = years + ' years in 1 day intervals';
				button.setAttribute('aria-label', button.dataset.tooltip);
				button.tabIndex = 0;
				(button.querySelector('.js-button-text') || button).textContent = years + 'Y';
				button.onclick = () => select(years);
				five.before(button);
			}
		}
		new MutationObserver(mount).observe(bar, { childList: true, subtree: true });
		mount();
		return true;
	}

	let warned = false;
	const dismissed = new WeakSet();
	function dismissPromos() {
		const layer = document.getElementById('overlap-manager-root');
		if (!layer) return;
		for (const close of layer.querySelectorAll('button[data-qa-id~="promo-dialog-close-button"], button[class*="overlayBtn-"][aria-label="Close"]')) {
			if (dismissed.has(close)) continue;
			const dialog = close.closest('[role="dialog"], [class^="dialog-"], [class*=" dialog-"]');
			if (!dialog) continue;
			const text = dialog.textContent;
			const timeout = /exceeded your plan.s time limit|Get results from more complex scripts|计算时间超出|超出.*计算时间限制/i.test(text);
			const promo = close.matches('[data-qa-id~="promo-dialog-close-button"]');
			if (!promo && !(timeout && /Upgrade now|立即升级/i.test(text))) continue;
			dismissed.add(close);
			close.click();
			if (timeout && !warned) {
				warned = true;
				showToast('指标计算超时，部分结果可能未更新');
			}
		}
	}

	onReady(() => {
		if (!addYearRanges()) {
			const pending = new MutationObserver(() => {
				if (addYearRanges()) pending.disconnect();
			});
			pending.observe(document.body, { childList: true, subtree: true });
		}
		if (document.querySelector('.layout__area--topleft')) watchUnreadCount();
		else {
			const pending = new MutationObserver(() => {
				if (!document.querySelector('.layout__area--topleft')) return;
				pending.disconnect();
				watchUnreadCount();
			});
			pending.observe(document.body, { childList: true, subtree: true });
		}
		const observer = new MutationObserver(dismissPromos);
		function watchLayer() {
			const layer = document.getElementById('overlap-manager-root');
			if (!layer) return;
			observer.disconnect();
			observer.observe(layer, { childList: true, subtree: true, characterData: true });
			dismissPromos();
		}
		new MutationObserver(watchLayer).observe(document.body, { childList: true });
		watchLayer();
	});
}

;
// --- Module: x_linear.js ---
// Last modified: Wednesday, December 16, 2026 at 10:49:28 UTC+08:00
// Linear issue properties sidebar, loaded by X Nox Runtime.
(() => {
	'use strict';
	if (location.hostname !== 'linear.app') return;

	const key = 'linear.issue.sidebar';
	const selector = '[data-contextual-menu]';
	const issue = () => /^\/[^/]+\/issue\/[^/]+/.test(location.pathname);
	const minWidth = 160;
	const clamp = (width, max) => Math.min(max, Math.max(minWidth, width));

	GM_addStyle(`
		.x-issue-grid[data-width] {
			grid-template-columns: minmax(12px, 1fr) minmax(0, 1040px) var(--x-properties) minmax(12px, 1fr) !important;
			column-gap: 24px !important;
		}
		/* The grip shares the third column. Keep the panel out of implicit row two. */
		.x-properties-slot > [data-contextual-menu] {
			grid-row: 1;
			min-width: 0;
		}
		.x-issue-grid[data-width] > :first-child {
			min-width: 0;
		}
		.x-issue-grid[data-width="0"] > .x-properties-slot > [data-contextual-menu] {
			display: none !important;
		}
		.x-issue-grip {
			grid-area: 1 / 3;
			position: sticky;
			top: calc(50% - 32px);
			align-self: start;
			justify-self: start;
			margin-left: -17px;
			width: 10px;
			height: 64px;
			display: grid;
			place-items: center;
			cursor: col-resize;
			touch-action: none;
			user-select: none;
			z-index: 2;
		}
		.x-issue-grip::before {
			content: '';
			width: 3px;
			height: 36px;
			background: currentColor;
			border-radius: 3px;
			opacity: .14;
		}
		.x-issue-grid[data-width="0"] > .x-issue-grip {
			grid-column: 4;
			justify-self: end;
			margin: 0 24px 0 0;
			width: 28px;
			height: 28px;
			top: 48px;
			-webkit-app-region: no-drag;
			cursor: pointer;
			border-radius: 6px;
		}
		.x-issue-header {
			padding-right: 48px !important;
		}
		.x-issue-grid[data-width="0"] > .x-issue-grip.x-in-header {
			position: fixed;
			margin: 0;
			top: var(--x-top);
			left: var(--x-left);
			z-index: var(--x-header-layer);
		}
		.x-issue-grid[data-width="0"] > .x-issue-grip:hover {
			background: color-mix(in srgb, currentColor 8%, transparent);
		}
		.x-issue-grid[data-width="0"] > .x-issue-grip::before {
			box-sizing: border-box;
			width: 16px;
			height: 14px;
			border: 1.5px solid;
			border-radius: 4px;
			background: linear-gradient(currentColor 0 0) right 3px center / 1.5px 8px no-repeat;
			opacity: .6;
		}
		.x-issue-grid > .x-issue-grip:is(:hover, :active, :focus-visible)::before { opacity: .8; }
		@media (prefers-reduced-motion: no-preference) {
			.x-issue-grid.x-toggling { transition: grid-template-columns 150ms ease; }
		}
	`);

	function attach(grid, panel) {
		const slot = panel.parentElement;
		const grip = document.createElement('div');
		grip.className = 'x-issue-grip';
		const resizeHint = 'Drag to resize · Double-click to hide properties';
		grip.title = resizeHint;
		grip.tabIndex = 0;
		grip.setAttribute('role', 'separator');
		grip.setAttribute('aria-orientation', 'vertical');
		grip.setAttribute('aria-label', 'Issue properties');
		grip.setAttribute('aria-valuemin', '0');
		let saved = GM_getValue(key, null);
		let drag, frame, timer, header;
		const limit = () => Math.min(520, grid.clientWidth - 500);
		const current = () => Math.round(panel.getBoundingClientRect().width);

		// Find the issue toolbar above the scroll viewport, even halfway down a page.
		function positionButton(collapsed) {
			if (!collapsed) {
				header?.classList.remove('x-issue-header');
				header = null;
				grip.classList.remove('x-in-header');
				return;
			}
			if (!header?.isConnected) {
				let viewport = grid;
				while (viewport && !/auto|scroll/.test(getComputedStyle(viewport).overflowY))
					viewport = viewport.parentElement;
				if (!viewport) return;
				const { left, top, width } = viewport.getBoundingClientRect();
				header = document.elementsFromPoint(left + width / 2, top - 16).find(el => {
					const r = el.getBoundingClientRect();
					return r.height >= 32 && r.height <= 64 && Math.abs(r.bottom - top) <= 4 &&
						Math.abs(r.left - left) <= 8 && r.width >= width - 16 &&
						el.querySelector('button, [role="button"]');
				});
				if (!header) return;
				header.classList.add('x-issue-header');
			}
			const r = header.getBoundingClientRect();
			// Linear's toolbar wrapper sits above the scroll viewport.
			const layer = Math.max(0, ...[header, header.parentElement].map(el => Number(getComputedStyle(el).zIndex) || 0));
			grip.style.setProperty('--x-header-layer', layer + 1);
			grip.style.setProperty('--x-top', (r.top + (r.height - 28) / 2) + 'px');
			grip.style.setProperty('--x-left', (r.right - 38) + 'px');
			grip.classList.add('x-in-header');
		}

		function render(width) {
			const size = width ? clamp(width, limit()) : 0;
			positionButton(!size);
			grid.dataset.width = size;
			grid.style.setProperty('--x-properties', size + 'px');
			grip.title = size ? resizeHint : 'Show properties · Click or drag left';
			grip.setAttribute('aria-valuenow', size);
		}

		function save(width) {
			saved = { width: width || saved?.width || drag?.start || 320, collapsed: !width };
			GM_setValue(key, saved);
			render(width);
		}

		function toggle() {
			const width = current();
			if (!saved) saved = { width };
			render(width);
			void grid.offsetWidth;
			grid.classList.add('x-toggling');
			clearTimeout(timer);
			timer = setTimeout(() => grid.classList.remove('x-toggling'), 160);
			save(width ? 0 : saved.width);
		}

		function reset() {
			positionButton(false);
			grid.removeAttribute('data-width');
			grid.style.removeProperty('--x-properties');
			grid.classList.remove('x-issue-grid', 'x-toggling');
			slot.classList.remove('x-properties-slot');
			grip.remove();
			grip.title = resizeHint;
			clearTimeout(timer);
			cancelAnimationFrame(frame);
			drag = null;
		}

		function layout() {
			if (limit() < 240) return reset();
			if (!grip.isConnected) {
				if (getComputedStyle(grid).gridTemplateColumns.split(' ').length !== 4 ||
					getComputedStyle(panel).gridColumnStart !== '3' || !current()) return;
				grid.classList.add('x-issue-grid');
				slot.classList.add('x-properties-slot');
				grid.append(grip);
			}
			grip.setAttribute('aria-valuemax', limit());
			if (saved) render(saved.collapsed ? 0 : saved.width);
			else grip.setAttribute('aria-valuenow', current());
		}

		grip.ondblclick = () => {
			if (current()) toggle();
		};
		grip.onkeydown = event => {
			if (!['ArrowLeft', 'ArrowRight', 'Enter', ' '].includes(event.key)) return;
			event.preventDefault();
			event.stopPropagation();
			if (event.key === 'ArrowLeft') save(clamp(current() + 20, limit()));
			else if (event.key === 'ArrowRight') save(current() <= minWidth ? 0 : current() - 20);
			else toggle();
		};
		grip.onpointerdown = event => {
			if (event.button !== 0 || !event.isPrimary) return;
			grid.classList.remove('x-toggling');
			grip.setPointerCapture(event.pointerId);
			drag = { x: event.clientX, start: current() };
		};
		grip.onpointermove = event => {
			if (!drag || !grip.hasPointerCapture(event.pointerId)) return;
			const delta = drag.x - event.clientX;
			if (drag.width === undefined && Math.abs(delta) < 3) return;
			const width = drag.start + delta;
			drag.width = width < (drag.start ? 96 : 12) ? 0 : clamp(Math.round(width), limit());
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(() => render(drag.width));
		};
		grip.onpointerup = () => {
			cancelAnimationFrame(frame);
			if (drag?.width !== undefined) save(drag.width);
			else if (drag?.start === 0) toggle();
			drag = null;
		};
		grip.onlostpointercapture = () => {
			if (!drag) return;
			reset();
			layout();
		};
		const resize = new ResizeObserver(layout);
		resize.observe(grid);
		layout();
		return () => {
			resize.disconnect();
			reset();
		};
	}

	let active, pending;
	function sync() {
		pending = null;
		if (active && (!issue() || !active.panel.isConnected)) {
			active.dispose();
			active = null;
		}
		if (active || !issue()) return;
		for (const title of document.querySelectorAll('h3')) {
			if (title.textContent.trim() !== 'Properties') continue;
			const panel = title.closest(selector);
			const grid = panel?.parentElement?.parentElement;
			if (!grid || getComputedStyle(grid).display !== 'grid' ||
				getComputedStyle(grid.firstElementChild).gridColumnStart !== '2') continue;
			active = { panel, dispose: attach(grid, panel) };
			break;
		}
	}

	const observer = new MutationObserver(() => {
		if (pending || (active?.panel.isConnected && issue()) || (!active && !issue())) return;
		pending = requestAnimationFrame(sync);
	});

	// At document-start Linear can still replace the initial body during startup.
	observer.observe(document, { childList: true, subtree: true });
	if (document.body) sync();
})();

;
// --- Module: x_dida365.js ---
// Last modified: Thursday, December 24, 2026 at 18:10:34 UTC+08:00
function handleDida365() {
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

	const syncPwaThemeColor = registerTitleBar('dida365', {
		light: LIGHT_THEME_COLOR,
		dark: () => getComputedStyle(document.body).getPropertyValue('--main-background-color').trim() || '#242424'
	}, () => document.body?.matches(DARK_THEME), applyThemeColor);

	function applyThemeColor(color) {
		const { head, body } = document;
		// Wait for the parser to finish the head so we can reuse its theme-color.
		if (!head || !body) return;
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
}

;
// --- Module: x_shopee_workflow.js ---
// Last modified: Thursday, December 17, 2026 at 14:29:57 UTC+08:00
function handleShopeeWorkflow() {
	function whenReady(run) {
		if (run()) return;
		const observer = new MutationObserver(() => {
			if (run()) {
				observer.disconnect();
				clearTimeout(timeout);
			}
		});
		const timeout = setTimeout(() => observer.disconnect(), 8000);
		observer.observe(document.documentElement, {
			childList: true, subtree: true, attributes: true,
			attributeFilter: ['href', 'data-authurl', 'data-email', 'id', 'class'],
		});
	}

	function autoLogin(cookie, selector, attribute) {
		const path = location.pathname;
		whenReady(() => {
			if (location.pathname !== path) return true;
			const target = document.querySelector(selector)?.getAttribute(attribute);
			if (!target) return false;
			const url = URL.parse(target, location.href);
			if (url?.protocol !== 'https:' || url.href === location.href) return false;
			const attempts = Number(document.cookie.split(/;\s*/).find(item => item.startsWith(cookie + '='))?.split('=')[1]) || 0;
			if (attempts >= 2) {
				showToast('Automatic login paused. Please sign in manually.');
				return true;
			}
			document.cookie = `${cookie}=${attempts + 1}; Max-Age=60; SameSite=Lax; Secure`;
			if (document.cookie.split(/;\s*/).includes(`${cookie}=${attempts + 1}`)) location.href = url.href;
			return true;
		});
	}

	function isWorkLogin(url) {
		const next = URL.parse(url.searchParams.get('continue'));
		const targets = [next, URL.parse(url.searchParams.get('redirect_uri'))];
		if (next?.origin === 'https://accounts.google.com') {
			targets.push(URL.parse(next.searchParams.get('redirect_uri')));
		}
		return targets.some(target => target?.protocol === 'https:' &&
			/(^|\.)(shopee\.io|seatalkweb\.com)$/.test(target.hostname));
	}

	const { hostname, pathname, href } = location;
	if (hostname === 'confluence.shopee.io') {
		enableMermaidViewer();
		if (pathname === '/login.action') autoLogin('confluence-login', '#use_idp_button_js', 'href');
		else whenReady(() => {
			const wm = document.getElementById('wm');
			if (!wm) return false;
			wm.style.display = 'none';
			return true;
		});
	} else if (hostname === 'jira.shopee.io' && pathname === '/login.jsp') {
		autoLogin('jira-login', '#login-form .buttons-container button', 'data-authurl');
	} else if (hostname === 'accounts.google.com' && isWorkLogin(new URL(href))) {
		whenReady(() => {
			if (location.href !== href) return true;
			const selector = '[data-email$="@shopee.com" i]';
			if (!document.querySelector(selector)) return false;
			setTimeout(() => {
				const accounts = document.querySelectorAll(selector);
				if (location.href === href && accounts.length === 1) accounts[0].click();
			}, 500);
			return true;
		});
	} else if (/(^|\.)seatalkweb\.com$/.test(hostname)) {
		whenReady(() => {
			const panel = document.querySelector('#root .home-main-window');
			if (!panel) return false;
			Object.assign(panel.style, { width: '100%', height: '100%' });
			hideSelector('.ant-notification');
			return true;
		});
	}
}

function enableMermaidViewer() {
	const selector = '#main-content .mermaid > svg[viewBox]';
	GM_addStyle(`
		${selector} { cursor: zoom-in; }
		html:has(dialog.x-mermaid[open]) { overflow: hidden; }
		dialog.x-mermaid {
			width: 96vw; height: 94vh; max-width: none; max-height: none;
			padding: 0; margin: auto; border: 0; border-radius: 14px;
			background: white; overflow: hidden; touch-action: none;
			user-select: none; cursor: grab;
		}
		dialog.x-mermaid::backdrop { background: rgb(0 0 0 / 55%); }
		dialog.x-mermaid:active { cursor: grabbing; }
		dialog.x-mermaid > svg {
			position: absolute; inset: 0; transform-origin: 0 0;
			max-width: none !important; pointer-events: none;
		}
		dialog.x-mermaid > button {
			position: absolute; top: 12px; right: 12px; display: grid; place-items: center;
			width: 30px; height: 30px; padding: 0; border: 0; border-radius: 50%;
			background: #f0f0f2; color: #444; font: 20px/1 system-ui; cursor: pointer;
		}
		dialog.x-mermaid > button:hover { background: #e2e2e5; }
	`);
	document.addEventListener('click', event => {
		const svg = event.target.closest(selector);
		if (!svg || event.target.closest('a') || event.defaultPrevented) return;
		const { width, height } = svg.viewBox.baseVal;
		if (!width || !height) return;

		const dialog = document.createElement('dialog');
		dialog.className = 'x-mermaid';
		dialog.setAttribute('aria-label', 'Mermaid · 滚轮缩放，拖动平移，双击复位');
		const close = document.createElement('button');
		close.textContent = '×';
		close.title = '关闭 (Esc)';
		close.setAttribute('aria-label', '关闭');
		close.onclick = () => dialog.close();

		// Move the SVG so marker and clip-path IDs remain unique.
		const placeholder = document.createElement('div');
		placeholder.style.height = svg.getBoundingClientRect().height + 'px';
		const original = svg.style.cssText;
		svg.replaceWith(placeholder);
		dialog.append(svg, close);
		document.body.append(dialog);
		dialog.showModal();
		dialog.onkeydown = e => {
			if (e.key !== 'Escape') return;
			e.preventDefault();
			e.stopPropagation();
			dialog.close();
		};
		dialog.onclose = () => {
			svg.style.cssText = original;
			placeholder.replaceWith(svg);
			dialog.remove();
		};

		let x, y, scale, drag;
		function render() {
			svg.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
		}
		function fit() {
			scale = Math.min((dialog.clientWidth - 48) / width, (dialog.clientHeight - 96) / height);
			x = (dialog.clientWidth - width * scale) / 2;
			y = (dialog.clientHeight - height * scale) / 2;
			render();
		}
		svg.style.width = width + 'px';
		svg.style.height = height + 'px';
		fit();
		dialog.ondblclick = fit;
		dialog.onwheel = e => {
			e.preventDefault();
			const next = Math.min(12, Math.max(.05, scale * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .002))));
			x += (e.offsetX - x) * (1 - next / scale);
			y += (e.offsetY - y) * (1 - next / scale);
			scale = next;
			render();
		};
		dialog.onpointerdown = e => {
			if (e.target !== dialog || e.button !== 0) return;
			dialog.setPointerCapture(e.pointerId);
			drag = { x: e.clientX - x, y: e.clientY - y };
		};
		dialog.onpointermove = e => {
			if (!drag || !dialog.hasPointerCapture(e.pointerId)) return;
			x = e.clientX - drag.x;
			y = e.clientY - drag.y;
			render();
		};
		dialog.onlostpointercapture = () => { drag = null; };
	});
}

;
// --- Module: x_nox_runtime.user.js ---
function main() {
	if (location.hostname === 'dida365.com') return onRootReady(handleDida365);
	if (location.hostname.endsWith('.tradingview.com') || location.hostname === 'tradingview.com') return onRootReady(handleTradingView);

	onReady(() => {
		handleSiteTweaks();
		handleShopeeWorkflow();
	});
}

main();
