// ==UserScript==
// Last modified: Tuesday, December 22, 2026 at 20:18:53 UTC+08:00
// @name         X Copy MarkDown
// @namespace    https://gist.github.com/vhxubo/e94b0cceadf0291050f05ab1c0bb19c9
// @homepage     https://gist.github.com/vhxubo/e94b0cceadf0291050f05ab1c0bb19c9
// @version      0.20
// @description  Copy page title & URL in various formats (Markdown, Rich, Plain)
// @author       X
// @match        http://*/*
// @match        https://*/*
// @icon         https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Clipboard/3D/clipboard_3d.png
// @grant        GM_registerMenuCommand
// @grant        GM_setClipboard
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-start
// @updateURL    https://raw.githubusercontent.com/zxux/republic/main/dist/x_copy_markdown.user.js
// @downloadURL  https://raw.githubusercontent.com/zxux/republic/main/dist/x_copy_markdown.user.js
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
// --- Module: x_copy_markdown.js ---
// Last modified: Wednesday, December 16, 2026 at 09:59:39 UTC+08:00
// ── Format Definitions ──────────────────────────────────

const FORMAT = {
	MARKDOWN:   "MarkDown",
	TITLE_ONLY: "TitleOnly",
	URL_ONLY:   "UrlOnly",
	TITLE_URL:  "TitleUrl",
	RICH_TITLE: "RichTitle",
};

// ── Copy Logic ───────────────────────────────────────────

const SHORTEN_TITLE_KEY = 'shortenTitle';
const LAST_FORMAT_KEY = 'lastCopyFormat';
const TITLE_SEPARATOR = /\s+[-–—]\s+|\s*\|\s*/g;
const canSavePreferences = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
let shortenTitleForPage = true;
let lastFormatForPage = FORMAT.MARKDOWN;

function getShortenTitle() {
	return canSavePreferences ? GM_getValue(SHORTEN_TITLE_KEY, true) : shortenTitleForPage;
}

function setShortenTitle(value) {
	shortenTitleForPage = value;
	if (canSavePreferences) GM_setValue(SHORTEN_TITLE_KEY, value);
}

function readCopyPage() {
	return {
		title: document.title,
		url: document.URL,
		siteName: document.querySelector('meta[property="og:site_name"]')?.content.trim(),
	};
}

function stripSiteSuffix(title, siteName) {
	if (!siteName) return title;
	for (const separator of title.matchAll(TITLE_SEPARATOR)) {
		const suffix = title.slice(separator.index + separator[0].length);
		const prefix = title.slice(0, separator.index).trim();
		if (prefix && suffix.trim().toLowerCase() === siteName.toLowerCase()) return prefix;
	}
	return title;
}

function simplifyCopyTitle(title, location, siteName) {
	if (location.hostname !== 'confluence.shopee.io') return stripSiteSuffix(title, siteName);
	const slug = /^\/display\/[^/]+\/([^/]+)\/?$/.exec(location.pathname)?.[1];
	if (!slug) return stripSiteSuffix(title, siteName);

	let pageName;
	try {
		pageName = decodeURIComponent(slug.replace(/\+/g, ' ')).replace(/\s+/g, ' ').trim();
	} catch {
		return title;
	}
	const withoutSite = stripSiteSuffix(title, 'Shopee Confluence');
	if (!pageName || withoutSite === title) return title;
	if (withoutSite.replace(/\s+/g, ' ').trim() === pageName) return withoutSite;
	for (const separator of withoutSite.matchAll(TITLE_SEPARATOR)) {
		const prefix = withoutSite.slice(0, separator.index).trim();
		if (prefix.replace(/\s+/g, ' ') === pageName) return prefix;
	}
	return title;
}

function formatCopy(format, page, shortenTitle) {
	const { url } = page;
	const location = new URL(url);
	const title = shortenTitle ? simplifyCopyTitle(page.title, location, page.siteName) : page.title;
	let text;
	let label = title;

	switch (format) {
		case FORMAT.MARKDOWN: {
			const site = location.hostname.replace(/^www\./, '').split('.')[0];
			label = title === page.title && !/[|-]/.test(title) ? `${title} - ${site}` : title;
			text = `[${label}](${url})`;
			break;
		}

		case FORMAT.TITLE_ONLY:
			text = title;
			break;

		case FORMAT.URL_ONLY:
			text = url;
			break;

		case FORMAT.RICH_TITLE: {
			const link = document.createElement('a');
			link.href = url;
			link.textContent = title;
			return { text: link.outerHTML, type: 'html', title, target: link.href, toast: `//  ${title}  //` };
		}

		case FORMAT.TITLE_URL:
			text = `${title} - ${url}`;
			break;
	}

	return { text, type: 'text', title: label, target: url, toast: text };
}

function reportCopyError(message, error, status) {
	console.error('[X Copy MarkDown]', message, error);
	if (status?.isConnected) {
		status.classList.add('error');
		status.textContent = message;
		return;
	}
	try {
		showToast('X Copy MarkDown · ' + message);
	} catch {
		window.alert('X Copy MarkDown · ' + message);
	}
}

async function copyAs(format) {
	let output;
	try {
		output = formatCopy(format, readCopyPage(), getShortenTitle());
		await GM_setClipboard(output.text, output.type);
	} catch (error) {
		reportCopyError('Copy failed. Please try again.', error);
		return;
	}
	showToast(output.toast);
}

function matchesCopyShortcut(event, key) {
	if (!event.ctrlKey || event.metaKey || event.getModifierState('AltGraph')) return false;
	// Vivaldi on Windows reserves Ctrl+Shift+M for its mail panel.
	const alternate = X.platform === 'Windows' && event.altKey && !event.shiftKey;
	return (alternate || (event.shiftKey && !event.altKey)) &&
		(event.code === 'Key' + key.toUpperCase() || event.key?.toLowerCase() === key);
}

function appendPreviewURL(parent, url, muted = false) {
	const span = document.createElement('span');
	span.className = muted ? 'url muted' : 'url';
	// Keep natural URL breakpoints without inserting whitespace into selected text.
	for (const [index, part] of url.split(/(?<=\/)|(?=[?&#])/).entries()) {
		if (index) span.append(document.createElement('wbr'));
		span.append(part);
	}
	parent.append(span);
}

// ── Popup Menu ───────────────────────────────────────────

function createCopyMenu() {
	const items = [
		['Markdown link', FORMAT.MARKDOWN],
		['Rich link', FORMAT.RICH_TITLE],
		['Title and URL', FORMAT.TITLE_URL],
		['Title only', FORMAT.TITLE_ONLY],
		['URL only', FORMAT.URL_ONLY],
	];
	let dialog;
	let handleKeydown;

	function show() {
		if (dialog) return;
		const host = document.createElement('div');
		try {
			openDialog(host);
		} catch (error) {
			host.remove();
			dialog = null;
			handleKeydown = null;
			reportCopyError('Could not open copy menu. Please try again.', error);
		}
	}

	function openDialog(host) {
		const page = readCopyPage();
		const canShorten = simplifyCopyTitle(page.title, new URL(page.url), page.siteName) !== page.title;
		const isMac = /Mac/i.test(navigator.platform);
		host.style.setProperty('all', 'initial', 'important');
		const root = host.attachShadow({ mode: 'closed' });
		// Trusted Types pages reject HTML strings, including in shadow roots.
		const style = document.createElement('style');
		style.textContent = `
				dialog {
					color-scheme: light dark;
					--surface: color-mix(in srgb, CanvasText 4%, Canvas);
					--line: color-mix(in srgb, CanvasText 11%, Canvas);
					--muted: color-mix(in srgb, CanvasText 64%, Canvas);
					--action: light-dark(#005fc2, #0966c8);
					box-sizing: border-box; width: min(720px, calc(100vw - 32px));
					max-height: calc(100dvh - 32px); overflow: auto;
					font: 14px/1.4 system-ui, sans-serif; direction: ltr;
					letter-spacing: normal; text-transform: none; text-align: left;
					color: CanvasText; background: Canvas; padding: 18px;
					border: 1px solid var(--line);
					border-radius: 18px; box-shadow: 0 16px 56px #0004;
				}
				dialog::backdrop { background: rgb(20 25 34 / 16%); }
				.shorten-title { display: flex; align-items: center; gap: 7px; cursor: pointer; }
				.shorten-title input { margin: 0; width: 16px; height: 16px; }
				.shorten-title:has(:disabled) { color: var(--muted); cursor: default; }
				.layout { display: grid; grid-template-columns: minmax(170px, 30%) minmax(0, 1fr); gap: 16px; align-items: start; }
				.formats { display: grid; align-content: start; gap: 2px; }
				button {
					border: 0; border-radius: 8px; background: transparent; color: inherit;
					font: inherit; cursor: pointer;
				}
				.formats button {
					display: flex; align-items: center; justify-content: space-between; gap: 8px;
					width: 100%; padding: 7px 11px; min-height: 36px; text-align: left;
				}
				.formats button:not([aria-pressed="true"]):hover { background: var(--surface); }
				.formats button[aria-pressed="true"] {
					background: light-dark(#e7f1ff, #233d5c);
					color: light-dark(#144d91, #c4dfff);
					font-weight: 600;
				}
				:focus-visible { outline: 2px solid Highlight; outline-offset: 2px; }
				.formats button:focus-visible { outline: none; background: light-dark(#dcecff, #29496d); }
				kbd {
					font: 12px/1 system-ui, sans-serif; font-variant-numeric: tabular-nums;
					color: var(--muted); padding-inline: 3px;
				}
				.formats button[aria-pressed="true"] kbd { color: inherit; }
				.preview {
					box-sizing: border-box; min-width: 0; min-height: 80px; padding: 16px;
					background: var(--surface); border: 1px solid var(--line); border-radius: 12px;
				}
				.result { max-height: min(26dvh, 174px); overflow: auto; overflow-wrap: anywhere; }
				.result p { margin: 0; white-space: pre-wrap; }
				.result .markdown { font-family: ui-monospace, monospace; }
				.result .url { font-family: ui-monospace, monospace; }
				.result .rich { color: LinkText; text-decoration: underline; }
				.result .muted, .result .target { color: var(--muted); }
				.result .target { margin-top: 8px; font-size: 12px; }
				footer {
					display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px;
					margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--line);
				}
				.copy {
					display: inline-flex; align-items: center; justify-content: center; gap: 8px;
					min-width: 106px; min-height: 36px; margin-inline-start: auto; padding: 6px 16px;
					background: var(--action); color: white; font-weight: 600;
				}
				.copy svg { display: block; opacity: .9; }
				.copy-status.error {
					flex-basis: 100%; font-size: 13px; color: light-dark(#b42318, #ffaaa2);
				}
				.copy-status:not(.error) {
					position: absolute; width: 1px; height: 1px; overflow: hidden;
					clip-path: inset(50%); white-space: nowrap;
				}
				@media (forced-colors: active) {
					.formats button:focus-visible, .formats button[aria-pressed="true"], .copy {
						forced-color-adjust: none; background: Highlight; color: HighlightText;
					}
				}
				@media (width < 600px) {
					dialog { padding: 16px; }
					.layout { grid-template-columns: minmax(0, 1fr); gap: 12px; }
					.preview { padding: 12px; }
				}
		`;
		root.append(style);

		function add(parent, tag, attrs = {}) {
			const el = tag === 'svg' || tag === 'path'
				? document.createElementNS('http://www.w3.org/2000/svg', tag)
				: document.createElement(tag);
			for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
			parent.append(el);
			return el;
		}

		dialog = add(root, 'dialog', { 'aria-label': 'Copy format' });
		const layout = add(dialog, 'div', { class: 'layout' });
		const formats = add(layout, 'div', { class: 'formats', role: 'group', 'aria-label': 'Formats' });
		const preview = add(layout, 'div', { class: 'preview' });
		const result = add(preview, 'div', { class: 'result', role: 'group', 'aria-label': 'Preview', tabindex: '0' });
		const previewText = add(result, 'p', { class: 'output' });
		const previewTarget = add(result, 'p', { class: 'target', hidden: '' });

		const footer = add(dialog, 'footer');
		const label = add(footer, 'label', { class: 'shorten-title' });
		const shortenSwitch = add(label, 'input', { type: 'checkbox' });
		shortenSwitch.checked = getShortenTitle();
		label.append('Remove site suffix');
		const copyButton = add(footer, 'button', { type: 'button', class: 'copy' });
		copyButton.append('Copy');
		const icon = add(copyButton, 'svg', {
			'aria-hidden': 'true', width: '16', height: '16', viewBox: '0 0 16 16', fill: 'none',
			stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
		});
		add(icon, 'path', { d: 'M14 3v5a2 2 0 0 1-2 2H2m3.5-3.5L2 10l3.5 3.5' });
		const copyStatus = add(footer, 'span', { class: 'copy-status', role: 'status' });
		const savedFormat = canSavePreferences ? GM_getValue(LAST_FORMAT_KEY, FORMAT.MARKDOWN) : lastFormatForPage;
		let selected = Math.max(0, items.findIndex(([, format]) => format === savedFormat));
		let output;

		function updatePreview() {
			const format = items[selected][1];
			output = formatCopy(format, page, shortenSwitch.checked);
			shortenSwitch.disabled = !canShorten || format === FORMAT.URL_ONLY;
			shortenSwitch.parentElement.title = format === FORMAT.URL_ONLY
				? 'URL only does not include a title' : canShorten ? '' : 'No known site suffix to remove';
			const rich = format === FORMAT.RICH_TITLE;
			previewText.replaceChildren();
			previewTarget.replaceChildren();
			previewText.classList.toggle('markdown', format === FORMAT.MARKDOWN);
			previewTarget.hidden = !rich;
			if (rich) {
				const link = document.createElement('a');
				link.className = 'rich';
				link.href = output.target;
				link.target = '_blank';
				link.rel = 'noopener noreferrer';
				link.textContent = output.title;
				previewText.append(link);
				appendPreviewURL(previewTarget, output.target);
			} else if (format === FORMAT.MARKDOWN) {
				const open = document.createElement('span');
				const delimiter = document.createElement('span');
				const close = document.createElement('span');
				for (const span of [open, delimiter, close]) span.className = 'muted';
				open.textContent = '[';
				delimiter.textContent = '](';
				close.textContent = ')';
				previewText.append(open, output.title, delimiter);
				appendPreviewURL(previewText, output.target, true);
				previewText.append(close);
			} else if (format === FORMAT.URL_ONLY) {
				appendPreviewURL(previewText, output.target);
			} else if (format === FORMAT.TITLE_URL) {
				previewText.append(output.title, ' - ');
				appendPreviewURL(previewText, output.target);
			} else {
				previewText.textContent = output.text;
			}
			result.scrollTop = 0;
		}

		function select(index) {
			if (copying || index === selected) return;
			buttons[selected].setAttribute('aria-pressed', 'false');
			selected = index;
			buttons[selected].setAttribute('aria-pressed', 'true');
			updatePreview();
		}

		let copying = false;
		async function copyAndClose() {
			if (copying) return;
			copying = true;
			const wasDisabled = shortenSwitch.disabled;
			shortenSwitch.disabled = true;
			copyStatus.classList.remove('error');
			copyStatus.textContent = '';
			try {
				await GM_setClipboard(output.text, output.type);
			} catch (error) {
				reportCopyError('Copy failed. Please try again.', error, copyStatus);
				return;
			} finally {
				copying = false;
				shortenSwitch.disabled = wasDisabled;
			}
			if (!host.isConnected || !dialog?.open) return;
			dialog.close();
		}

		const buttons = items.map(([label, format], index) => {
			const button = document.createElement('button');
			button.type = 'button';
			button.textContent = label;
			button.autofocus = index === selected;
			button.setAttribute('aria-pressed', String(index === selected));
			button.setAttribute('aria-keyshortcuts', String(index + 1));
			const key = document.createElement('kbd');
			key.textContent = String(index + 1);
			key.setAttribute('aria-hidden', 'true');
			button.append(key);
			if (format === FORMAT.MARKDOWN) {
				button.title = isMac ? 'Copy directly: ⌃⇧K' : 'Copy directly: Ctrl+Shift+K';
				if (X.platform === 'Windows') button.title += ' / Ctrl+Alt+K';
			}
			button.onpointermove = (event) => {
				if (copying || event.pointerType !== 'mouse' || !(event.movementX || event.movementY)) return;
				if (root.activeElement !== button) button.focus({ preventScroll: true });
				select(index);
			};
			button.onfocus = () => select(index);
			button.onclick = () => select(index);
			formats.append(button);
			return button;
		});
		shortenSwitch.onchange = () => {
			try {
				setShortenTitle(shortenSwitch.checked);
			} catch (error) {
				reportCopyError('Could not save the title setting.', error, copyStatus);
			}
			updatePreview();
		};
		copyButton.onclick = copyAndClose;
		updatePreview();
		handleKeydown = (event) => {
			const inFormats = buttons.includes(root.activeElement);
			const direction = { ArrowDown: 1, ArrowUp: -1 }[event.key];
			const directCopy = matchesCopyShortcut(event, 'k');
			const number = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey && /^[1-5]$/.test(event.key)
				? Number(event.key) : 0;
			if (!directCopy && !number && event.key !== 'Escape' && !(inFormats && (direction || event.key === 'Enter'))) return;

			event.preventDefault();
			event.stopPropagation();
			if (event.key === 'Escape') {
				dialog.close();
			} else if (copying) {
				return;
			} else if (number) {
				buttons[number - 1].focus();
			} else if (inFormats && direction) {
				buttons[(selected + direction + buttons.length) % buttons.length].focus();
			} else if (!event.repeat) {
				if (directCopy) select(0);
				copyAndClose();
			}
		};
		dialog.onclick = (event) => {
			if (event.target !== dialog) return;
			const rect = dialog.getBoundingClientRect();
			if (event.clientX < rect.left || event.clientX > rect.right ||
				event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
		};
		dialog.onclose = () => {
			lastFormatForPage = items[selected][1];
			host.remove();
			dialog = null;
			handleKeydown = null;
			try {
				if (canSavePreferences && lastFormatForPage !== savedFormat) GM_setValue(LAST_FORMAT_KEY, lastFormatForPage);
			} catch (error) {
				reportCopyError('Could not save the selected format.', error);
			}
		};
		document.documentElement.append(host);
		dialog.showModal();
	}
	return { show, isOpen: () => dialog?.open === true, keydown: (event) => handleKeydown(event) };
}

// ── Entry Point ──────────────────────────────────────────

function main() {
	if (window.top !== window.self) return;

	const menu = createCopyMenu();
	const isEditable = (target) => {
		if (!(target instanceof HTMLElement)) return false;
		if (target.isContentEditable) return true;

		const tag = target.tagName;
		if (tag === 'INPUT' || tag === 'TEXTAREA') return true;
		if (tag === 'SELECT' || tag === 'OPTION') return true;

		return target.closest('[role="textbox"]') !== null;
	};

	const menuLabel = X.platform === 'Windows' ? 'Copy format… (Ctrl+Alt+M)' : 'Copy format…';
	GM_registerMenuCommand(menuLabel, menu.show);

	window.addEventListener("keydown", (e) => {
		if (e.isComposing || e.keyCode === 229) return;
		if (menu.isOpen()) {
			menu.keydown(e);
			return;
		}
		const opensMenu = matchesCopyShortcut(e, 'm');
		if (!opensMenu && !matchesCopyShortcut(e, 'k')) return;
		if (e.composedPath().some(isEditable)) return;

		e.preventDefault();
		e.stopPropagation();
		if (e.repeat) return;
		if (opensMenu) menu.show();
		else copyAs(FORMAT.MARKDOWN);
	}, { capture: true });
}

;
// --- Module: x_copy_markdown.user.js ---
(function () {
	'use strict';
	if (X.platform === 'Windows') {
		onRootReady(() => {
			document.documentElement.dataset.xPlatform = 'windows';
		});
	}
	onReady(main);
})();
