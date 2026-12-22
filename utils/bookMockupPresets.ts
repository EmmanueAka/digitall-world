export type BookMockupPresetKey =
	| "studio-flatlay"
	| "warm-editorial-desk"
	| "dark-gallery"
	| "front-back-duo"
	| "angled-stand";

export interface BookMockupPreset {
	key: BookMockupPresetKey;
	name: string;
	tagline: string;
	stageBgClass: string;
	shadowPrimaryClass: string;
	shadowSecondaryClass: string;
	sheenClass: string;
	isDuoSpread?: boolean;
	tiltStyle?: React.CSSProperties;
}

export const BOOK_MOCKUP_PRESETS: BookMockupPreset[] = [
	{
		key: "studio-flatlay",
		name: "Studio Flat-Lay",
		tagline: "Clean grey table • Soft bottom-left cast shadow",
		stageBgClass: "bg-gradient-to-br from-[#e6e9ec] via-[#f1f3f5] to-[#ffffff]",
		shadowPrimaryClass: "-left-7 top-6 bg-slate-950/30 blur-2xl",
		shadowSecondaryClass: "-left-3 top-3 bg-slate-950/20 blur-md",
		sheenClass: "bg-gradient-to-bl from-white/15 via-transparent to-black/10",
	},
	{
		key: "warm-editorial-desk",
		name: "Warm Linen Desk",
		tagline: "Warm parchment backdrop • Golden afternoon light",
		stageBgClass: "bg-gradient-to-br from-[#e7dfd3] via-[#f3ede4] to-[#fbf8f3]",
		shadowPrimaryClass: "-left-8 top-7 bg-stone-900/28 blur-2xl",
		shadowSecondaryClass: "-left-3.5 top-3 bg-stone-900/18 blur-md",
		sheenClass: "bg-gradient-to-tr from-black/8 via-transparent to-amber-100/20",
	},
	{
		key: "dark-gallery",
		name: "Dark Gallery Spotlight",
		tagline: "Deep slate studio • Dramatic top rim highlight",
		stageBgClass: "bg-gradient-to-b from-[#0f172a] via-[#1e293b] to-[#090d16]",
		shadowPrimaryClass: "inset-x-2 -bottom-6 h-12 bg-black/75 blur-xl",
		shadowSecondaryClass: "-left-4 top-4 bg-black/50 blur-lg",
		sheenClass: "bg-gradient-to-b from-white/16 via-transparent to-black/25",
	},
	{
		key: "front-back-duo",
		name: "Front & Back Duo",
		tagline: "Side-by-side bookstore promo showcase",
		stageBgClass: "bg-gradient-to-br from-[#e8ecf0] via-[#f4f6f8] to-[#ffffff]",
		shadowPrimaryClass: "-left-5 top-5 bg-slate-950/25 blur-xl",
		shadowSecondaryClass: "-left-2 top-2 bg-slate-950/15 blur-sm",
		sheenClass: "bg-gradient-to-bl from-white/12 via-transparent to-black/8",
		isDuoSpread: true,
	},
	{
		key: "angled-stand",
		name: "Upright Display Stand",
		tagline: "Subtle bookstore shelf presentation angle",
		stageBgClass: "bg-gradient-to-b from-[#f3f0ee] via-[#ebe5e2] to-[#dfd7d3]",
		shadowPrimaryClass: "-left-6 top-7 bg-stone-950/32 blur-2xl",
		shadowSecondaryClass: "-left-2.5 top-3 bg-stone-950/20 blur-md",
		sheenClass: "bg-gradient-to-r from-black/12 via-white/10 to-transparent",
		tiltStyle: {
			transform: "perspective(1600px) rotateY(-10deg) rotateX(2deg)",
		},
	},
];
