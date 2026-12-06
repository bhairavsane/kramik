export function isFullscreenSupported(): boolean {
	if (typeof document === 'undefined') return false;
	const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
	return Boolean(el.requestFullscreen || el.webkitRequestFullscreen);
}

export function isFullscreenActive(): boolean {
	if (typeof document === 'undefined') return false;
	const doc = document as Document & { webkitFullscreenElement?: Element | null };
	return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

export async function toggleFullscreen(currentFallback: boolean): Promise<boolean> {
	if (typeof document === 'undefined') return false;
	const doc = document as Document & {
		webkitFullscreenElement?: Element | null;
		webkitExitFullscreen?: () => Promise<void> | void;
	};
	const el = document.documentElement as HTMLElement & {
		webkitRequestFullscreen?: () => Promise<void> | void;
	};

	if (isFullscreenActive()) {
		try {
			if (doc.exitFullscreen) await doc.exitFullscreen();
			else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
		} catch {
			// Ignore exit error
		}
		return false;
	}

	if (el.requestFullscreen) {
		try {
			await el.requestFullscreen({ navigationUI: 'hide' });
			return true;
		} catch {
			// Fall back to immersive viewport mode on restricted mobile browsers (e.g. iOS Safari).
		}
	} else if (el.webkitRequestFullscreen) {
		try {
			await el.webkitRequestFullscreen();
			return true;
		} catch {
			// Fall back below.
		}
	}

	const next = !currentFallback;
	if (next && typeof window !== 'undefined') {
		window.scrollTo(0, 1);
	}
	return next;
}

export function subscribeFullscreenChange(cb: (active: boolean) => void): () => void {
	if (typeof document === 'undefined') return () => {};
	const handler = () => cb(isFullscreenActive());
	document.addEventListener('fullscreenchange', handler);
	document.addEventListener('webkitfullscreenchange', handler);
	return () => {
		document.removeEventListener('fullscreenchange', handler);
		document.removeEventListener('webkitfullscreenchange', handler);
	};
}
