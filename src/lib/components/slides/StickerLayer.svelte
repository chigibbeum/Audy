<script lang="ts">
	import {
		normalizeAngle,
		snapAngle,
		stickerBox,
		type PlacedSticker
	} from '#lib/utils/slides/stickers.ts';

	type StickerChange = Partial<Pick<PlacedSticker, 'x' | 'y' | 'size' | 'rotation'>>;

	interface Props {
		stickers: readonly PlacedSticker[];
		/** Slide size in pixels */
		width: number;
		height: number;
		/** In the editor: stickers can be picked, moved, turned and resized */
		editable?: boolean;
		selectedId?: string | null;
		onSelect?: (id: string | null) => void;
		onChange?: (id: string, change: StickerChange) => void;
		onRemove?: (id: string) => void;
	}

	let {
		stickers,
		width,
		height,
		editable = false,
		selectedId = null,
		onSelect,
		onChange,
		onRemove
	}: Props = $props();

	let layer = $state<HTMLElement>();

	type Point = { x: number; y: number };
	type Gesture =
		| { kind: 'move'; id: string; pointer: number; dx: number; dy: number }
		| { kind: 'rotate'; id: string; pointer: number; startAngle: number; startRotation: number }
		| { kind: 'resize'; id: string; pointer: number; startDistance: number; startSize: number }
		| { kind: 'pinch'; id: string; startDistance: number; startAngle: number; startSize: number; startRotation: number };

	/** Pointers (mouse, pen, fingers) currently down on the layer, in screen pixels */
	const points = new Map<number, Point>();
	let gesture: Gesture | null = null;

	const find = (id: string | null) => stickers.find((sticker) => sticker.id === id);
	const degrees = (radians: number) => (radians * 180) / Math.PI;
	const angleBetween = (a: Point, b: Point) => degrees(Math.atan2(b.y - a.y, b.x - a.x));
	const distance = (a: Point, b: Point) => Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));

	/** The sticker's center on screen; the layer's rect already includes the preview's scaling */
	function centerOf(sticker: PlacedSticker): Point {
		const rect = layer!.getBoundingClientRect();
		return { x: rect.left + sticker.x * rect.width, y: rect.top + sticker.y * rect.height };
	}

	function toSlide(point: Point): Point {
		const rect = layer!.getBoundingClientRect();
		return { x: (point.x - rect.left) / rect.width, y: (point.y - rect.top) / rect.height };
	}

	function startPinch(sticker: PlacedSticker) {
		const [a, b] = [...points.values()];
		gesture = {
			kind: 'pinch',
			id: sticker.id,
			startDistance: distance(a, b),
			startAngle: angleBetween(a, b),
			startSize: sticker.size,
			startRotation: sticker.rotation
		};
	}

	function onPointerDown(event: PointerEvent) {
		if (!editable || !layer || (event.pointerType === 'mouse' && event.button !== 0)) return;
		const point = { x: event.clientX, y: event.clientY };
		points.set(event.pointerId, point);
		try {
			layer.setPointerCapture(event.pointerId);
		} catch {
			// The pointer is already gone; its later events won't arrive anyway
		}

		// A second finger anywhere on the slide pinches the selected sticker
		const selected = find(selectedId);
		if (points.size === 2 && selected) {
			startPinch(selected);
			event.preventDefault();
			return;
		}
		if (points.size > 1) return;

		const target = event.target as Element;
		const sticker = find(target.closest<HTMLElement>('[data-sticker]')?.dataset.sticker ?? null);
		if (!sticker) {
			gesture = null;
			onSelect?.(null);
			return;
		}
		event.preventDefault();
		onSelect?.(sticker.id);
		layer.querySelector<HTMLElement>(`[data-sticker="${sticker.id}"] .body`)?.focus({ preventScroll: true });

		const handle = target.closest<HTMLElement>('[data-handle]')?.dataset.handle;
		const center = centerOf(sticker);
		if (handle === 'rotate') {
			gesture = {
				kind: 'rotate',
				id: sticker.id,
				pointer: event.pointerId,
				startAngle: angleBetween(center, point),
				startRotation: sticker.rotation
			};
		} else if (handle === 'resize') {
			gesture = {
				kind: 'resize',
				id: sticker.id,
				pointer: event.pointerId,
				startDistance: distance(center, point),
				startSize: sticker.size
			};
		} else {
			const at = toSlide(point);
			gesture = { kind: 'move', id: sticker.id, pointer: event.pointerId, dx: sticker.x - at.x, dy: sticker.y - at.y };
		}
	}

	function onPointerMove(event: PointerEvent) {
		if (!points.has(event.pointerId) || !gesture) return;
		const point = { x: event.clientX, y: event.clientY };
		points.set(event.pointerId, point);
		const sticker = find(gesture.id);
		if (!sticker) return;

		switch (gesture.kind) {
			case 'move': {
				if (event.pointerId !== gesture.pointer) return;
				const at = toSlide(point);
				onChange?.(gesture.id, { x: at.x + gesture.dx, y: at.y + gesture.dy });
				break;
			}
			case 'rotate': {
				if (event.pointerId !== gesture.pointer) return;
				const turned = angleBetween(centerOf(sticker), point) - gesture.startAngle;
				onChange?.(gesture.id, { rotation: snapAngle(gesture.startRotation + turned) });
				break;
			}
			case 'resize': {
				if (event.pointerId !== gesture.pointer) return;
				const scale = distance(centerOf(sticker), point) / gesture.startDistance;
				onChange?.(gesture.id, { size: gesture.startSize * scale });
				break;
			}
			case 'pinch': {
				const [a, b] = [...points.values()];
				if (!a || !b) return;
				onChange?.(gesture.id, {
					size: (gesture.startSize * distance(a, b)) / gesture.startDistance,
					rotation: snapAngle(gesture.startRotation + normalizeAngle(angleBetween(a, b) - gesture.startAngle))
				});
				break;
			}
		}
	}

	function onPointerUp(event: PointerEvent) {
		points.delete(event.pointerId);
		if (!gesture) return;
		// Lifting either finger ends a pinch; the other finger doesn't start dragging
		if (gesture.kind === 'pinch' || gesture.pointer === event.pointerId) gesture = null;
	}

	// Trackpad pinches arrive as wheel events with ctrlKey. Listened to by hand:
	// the page must not zoom, which needs a listener that isn't passive.
	$effect(() => {
		if (!editable || !layer) return;
		const element = layer;
		function onWheel(event: WheelEvent) {
			const sticker = find(selectedId);
			const over = (event.target as Element).closest<HTMLElement>('[data-sticker]')?.dataset.sticker;
			if (!event.ctrlKey || !sticker || over !== sticker.id) return;
			event.preventDefault();
			onChange?.(sticker.id, { size: sticker.size * Math.exp(-event.deltaY * 0.01) });
		}
		element.addEventListener('wheel', onWheel, { passive: false });
		return () => element.removeEventListener('wheel', onWheel);
	});

	/**
	 * Keys for a focused sticker: arrows move (Shift for bigger steps),
	 * [ and ] turn, + and − resize, Delete removes. Kept from the editor's
	 * slide arrows.
	 */
	function onKeydown(event: KeyboardEvent, sticker: PlacedSticker) {
		const big = event.shiftKey;
		const step = big ? 0.05 : 0.01;
		const turn = big ? 15 : 5;
		let change: StickerChange | null = null;
		switch (event.key) {
			case 'ArrowLeft':
				change = { x: sticker.x - step };
				break;
			case 'ArrowRight':
				change = { x: sticker.x + step };
				break;
			case 'ArrowUp':
				change = { y: sticker.y - step };
				break;
			case 'ArrowDown':
				change = { y: sticker.y + step };
				break;
			case '[':
			case '{':
				change = { rotation: normalizeAngle(sticker.rotation - turn) };
				break;
			case ']':
			case '}':
				change = { rotation: normalizeAngle(sticker.rotation + turn) };
				break;
			case '+':
			case '=':
				change = { size: sticker.size * 1.1 };
				break;
			case '-':
			case '_':
				change = { size: sticker.size / 1.1 };
				break;
			case 'Delete':
			case 'Backspace':
				onRemove?.(sticker.id);
				break;
			default:
				return;
		}
		if (change) onChange?.(sticker.id, change);
		event.preventDefault();
		event.stopPropagation();
	}
</script>

<!--
	Laid out in slide pixels, like the rest of the slide, so the PNG matches.
	No percentages or translate(): html2canvas places those unreliably.
	Handles are sized by --preview-scale (set by SlideFrame) to stay finger-sized on screen.
-->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class="stickers"
	class:editable
	bind:this={layer}
	onpointerdown={onPointerDown}
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerUp}
>
	{#each stickers as sticker, index (sticker.id)}
		{@const box = stickerBox(sticker, width, height)}
		{#if editable}
			{@const selected = sticker.id === selectedId}
			<div
				class="sticker"
				class:selected
				data-sticker={sticker.id}
				style:left="{box.left}px"
				style:top="{box.top}px"
				style:width="{box.width}px"
				style:height="{box.height}px"
				style:transform="rotate({sticker.rotation}deg)"
			>
				<button
					type="button"
					class="body"
					aria-label="Sticker {index + 1} of {stickers.length}. Arrow keys move it, [ and ] turn it, plus and minus resize it, Delete removes it."
					aria-pressed={selected}
					onfocus={() => onSelect?.(sticker.id)}
					onkeydown={(event) => onKeydown(event, sticker)}
				>
					<img src={sticker.src} alt="" draggable="false" />
				</button>
				{#if selected}
					<!-- Pointer-only shortcuts; the keys above do the same -->
					<div class="handle rotate" data-handle="rotate" aria-hidden="true" title="Drag to turn">
						<svg viewBox="0 0 24 24">
							<path d="M20 12a8 8 0 1 1-2.6-5.9" />
							<path d="M20 4v5h-5" />
						</svg>
					</div>
					<div class="handle resize" data-handle="resize" aria-hidden="true" title="Drag to resize">
						<svg viewBox="0 0 24 24">
							<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
						</svg>
					</div>
				{/if}
			</div>
		{:else}
			<img
				class="sticker"
				src={sticker.src}
				alt=""
				style:left="{box.left}px"
				style:top="{box.top}px"
				style:width="{box.width}px"
				style:height="{box.height}px"
				style:transform="rotate({sticker.rotation}deg)"
			/>
		{/if}
	{/each}
</div>

<style>
	.stickers {
		position: absolute;
		inset: 0;
		pointer-events: none;
		/* One screen pixel, in slide pixels */
		--px: calc(1px / var(--preview-scale, 1));
		--handle: calc(36 * var(--px));
	}

	.stickers.editable {
		pointer-events: auto;
		touch-action: none;
	}

	/* Phones and tablets show a small preview; smaller handles crowd stickers less, and pinching works too */
	@media (max-width: 52rem) {
		.stickers {
			--handle: calc(28 * var(--px));
		}
	}

	.sticker {
		position: absolute;
		display: block;
		margin: 0;
		padding: 0;
		border: none;
		background: none;
		transform-origin: center;
	}

	div.sticker {
		cursor: grab;
		user-select: none;
	}

	div.sticker:active {
		cursor: grabbing;
	}

	div.sticker.selected {
		outline: calc(2 * var(--px)) dashed var(--slide-accent);
		outline-offset: calc(4 * var(--px));
		z-index: 1;
	}

	.body {
		display: block;
		width: 100%;
		height: 100%;
		padding: 0;
		border: none;
		background: none;
		cursor: inherit;
		outline: none;
	}

	.body:focus-visible {
		outline: calc(3 * var(--px)) solid var(--slide-accent);
		outline-offset: calc(8 * var(--px));
	}

	.body img {
		width: 100%;
		height: 100%;
		display: block;
		pointer-events: none;
	}

	.handle {
		position: absolute;
		width: var(--handle);
		height: var(--handle);
		display: grid;
		place-items: center;
		border-radius: 999px;
		background: #fffdf7;
		color: #22142d;
		box-shadow:
			0 0 0 calc(2 * var(--px)) var(--slide-accent),
			0 calc(2 * var(--px)) calc(8 * var(--px)) rgba(0, 0, 0, 0.35);
		touch-action: none;
	}

	.handle svg {
		width: 60%;
		height: 60%;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.25;
		stroke-linecap: round;
		stroke-linejoin: round;
		pointer-events: none;
	}

	/* Turn handle: above the top edge on a short stem, so it turns with the sticker */
	.rotate {
		left: calc(50% - var(--handle) / 2);
		top: calc(-1 * var(--handle) - 18 * var(--px));
		cursor: grab;
	}

	.rotate::after {
		content: '';
		position: absolute;
		left: calc(50% - var(--px));
		top: 100%;
		width: calc(2 * var(--px));
		height: calc(14 * var(--px));
		background: var(--slide-accent);
	}

	/* Resize handle: on the bottom-right corner */
	.resize {
		right: calc(-1 * var(--handle) / 2);
		bottom: calc(-1 * var(--handle) / 2);
		cursor: nwse-resize;
	}
</style>
