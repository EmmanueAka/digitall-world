export type CoverTemplateKey = string;

export type BookGenreCategory =
	| "All"
	| "Novel & Literary"
	| "Adventure & Travel"
	| "Historical & Romance"
	| "Children's Storybook"
	| "Fantasy & Gothic"
	| "Business & Non-Fiction";

export interface CoverTextZoneConfig {
	frontTitleAlign: "top" | "center" | "bottom";
	frontTitleFont: string;
	frontTitleSizePx: number;
	frontTitleColor: string;
	frontSubtitleSizePx: number;
	frontSubtitleColor: string;
	frontAuthorAlign: "top" | "bottom";
	frontAuthorColor: string;
	backBlurbTopPaddingPx: number;
	backTextColor: string;
	backAccentColor: string;
	backTextBackdrop?: boolean;
	frontTextShadowPreset?: "none" | "soft" | "hard" | "outline" | "glow";
	frontTextShadowColor?: string;
	frontTextShadowBlur?: number;
	frontTextShadowOffsetX?: number;
	frontTextShadowOffsetY?: number;
	frontBackgroundOpacity?: number;
	frontBackgroundScale?: number;
	frontBackgroundPositionX?: number;
	frontBackgroundPositionY?: number;
	frontBackgroundBlur?: number;
	frontBackgroundBrightness?: number;
	frontBackgroundContrast?: number;
	frontBackgroundGrayscale?: number;
	backBackgroundOpacity?: number;
	backBackgroundScale?: number;
	backBackgroundPositionX?: number;
	backBackgroundPositionY?: number;
	backBackgroundBlur?: number;
	backBackgroundBrightness?: number;
	backBackgroundContrast?: number;
	backBackgroundGrayscale?: number;
	hideTemplateArt?: boolean;
}

export interface BookCoverTemplate {
	key: CoverTemplateKey;
	name: string;
	genreCategory: Exclude<BookGenreCategory, "All">;
	tier: "free" | "premium";
	priceLabel: string;
	frontBgImageUrl: string;
	backBgImageUrl: string;
	spineBgColor: string;
	spineTextColor: string;
	zones: CoverTextZoneConfig;
}

export const BOOK_COVER_TEMPLATES: BookCoverTemplate[] = [
	{
		key: "corel-royal-navy",
		name: "Royal Executive Edition",
		genreCategory: "Business & Non-Fiction",
		tier: "free",
		priceLabel: "Free Starter",
		frontBgImageUrl: "/templates/covers/royal-navy-front.png",
		backBgImageUrl: "/templates/covers/royal-navy-back.png",
		spineBgColor: "#071e32",
		spineTextColor: "#fbbf24",
		zones: {
			frontTitleAlign: "top",
			frontTitleFont: "Cinzel",
			frontTitleSizePx: 30,
			frontTitleColor: "#ffffff",
			frontSubtitleSizePx: 14,
			frontSubtitleColor: "#fde68a",
			frontAuthorAlign: "bottom",
			frontAuthorColor: "#fbbf24",
			backBlurbTopPaddingPx: 24,
			backTextColor: "#f8fafc",
			backAccentColor: "#fbbf24",
			backTextBackdrop: false,
		},
	},
	{
		key: "corel-literary-botanical",
		name: "Botanical Literary Novel",
		genreCategory: "Novel & Literary",
		tier: "premium",
		priceLabel: "₦4,500 / $5",
		frontBgImageUrl: "/templates/covers/literary-botanical-front.png",
		backBgImageUrl: "/templates/covers/literary-botanical-back.png",
		spineBgColor: "#1d3544",
		spineTextColor: "#fef3c7",
		zones: {
			frontTitleAlign: "center",
			frontTitleFont: "Playfair Display",
			frontTitleSizePx: 32,
			frontTitleColor: "#ffffff",
			frontSubtitleSizePx: 14,
			frontSubtitleColor: "#fef3c7",
			frontAuthorAlign: "bottom",
			frontAuthorColor: "#ffffff",
			backBlurbTopPaddingPx: 40,
			backTextColor: "#ffffff",
			backAccentColor: "#fde68a",
			backTextBackdrop: true,
		},
	},
	{
		key: "corel-storybook-teal",
		name: "Illustrated Storybook",
		genreCategory: "Children's Storybook",
		tier: "free",
		priceLabel: "Free Starter",
		frontBgImageUrl: "/templates/covers/storybook-teal-front.png",
		backBgImageUrl: "/templates/covers/storybook-teal-back.png",
		spineBgColor: "#0e8585",
		spineTextColor: "#ffffff",
		zones: {
			frontTitleAlign: "top",
			frontTitleFont: "Fraunces",
			frontTitleSizePx: 34,
			frontTitleColor: "#0f292e",
			frontSubtitleSizePx: 14,
			frontSubtitleColor: "#134e4a",
			frontAuthorAlign: "bottom",
			frontAuthorColor: "#0f292e",
			backBlurbTopPaddingPx: 32,
			backTextColor: "#0f292e",
			backAccentColor: "#0f766e",
			backTextBackdrop: false,
		},
	},
];
