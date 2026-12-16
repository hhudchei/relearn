import type { CSSProperties } from 'react';
import type { Tag } from './db';

export interface TagStyleResult {
  style?: CSSProperties;
  className: string;
}

export interface TagBadgeStyleResult extends TagStyleResult {
  icon: string;
}

export const PRESET_TAG_COLORS = [
  { key: 'primary', hex: '#3c5aaa' },   // calm blue
  { key: 'secondary', hex: '#49654d' }, // green
  { key: 'tertiary', hex: '#715c00' },  // yellow/gold
  { key: 'outline', hex: '#747682' },   // slate grey
  { key: 'error', hex: '#ba1a1a' },     // error red
] as const;

export const PRESET_TAG_HEX: Record<string, string> = {
  primary: '#3c5aaa',
  secondary: '#49654d',
  tertiary: '#715c00',
  outline: '#747682',
  error: '#ba1a1a',
};

const BADGE_PRESET_CLASSES: Record<string, string> = {
  primary: 'bg-[#3c5aaa]/20 text-[#3c5aaa] border-[#3c5aaa]/10 border',
  secondary: 'bg-[#49654d]/20 text-[#49654d] border-[#49654d]/10 border',
  tertiary: 'bg-[#715c00]/20 text-[#715c00] border-[#715c00]/10 border',
  outline: 'bg-[#747682]/20 text-[#747682] border-[#747682]/10 border',
  error: 'bg-[#ba1a1a]/20 text-[#ba1a1a] border-[#ba1a1a]/10 border',
};

const SELECTABLE_PRESET_CLASSES: Record<string, string> = {
  primary: 'border-2 bg-[#3c5aaa]/20 text-[#3c5aaa] border-[#3c5aaa]/40',
  secondary: 'border-2 bg-[#49654d]/20 text-[#49654d] border-[#49654d]/40',
  tertiary: 'border-2 bg-[#715c00]/20 text-[#715c00] border-[#715c00]/40',
  outline: 'border-2 bg-[#747682]/20 text-[#747682] border-[#747682]/40',
  error: 'border-2 bg-[#ba1a1a]/20 text-[#ba1a1a] border-[#ba1a1a]/40',
};

const CARD_PRESET_CLASSES: Record<string, string> = {
  primary: 'bg-[#3c5aaa]/10 text-[#3c5aaa] border-[#3c5aaa]/20 border',
  secondary: 'bg-[#49654d]/10 text-[#49654d] border-[#49654d]/20 border',
  tertiary: 'bg-[#715c00]/10 text-[#715c00] border-[#715c00]/20 border',
  outline: 'bg-[#747682]/10 text-[#747682] border-[#747682]/20 border',
  error: 'bg-[#ba1a1a]/10 text-[#ba1a1a] border-[#ba1a1a]/20 border',
};

/** Resolve a preset color key or custom hex string to a hex color value. */
export function resolveTagHex(color: string, fallback: string = '#3c5aaa'): string {
  if (color.startsWith('#')) return color;
  return PRESET_TAG_HEX[color] ?? fallback;
}

/** Find a tag definition by name (case-insensitive). */
export function findTagByName(tags: Tag[], tagName: string): Tag | undefined {
  const lower = tagName.toLowerCase();
  return tags.find((t) => t.name.toLowerCase() === lower);
}

/** Styling for a tag chip/avatar given a color key or custom hex. */
export function getTagColorStyle(colorVal: string): TagStyleResult {
  if (colorVal.startsWith('#')) {
    return {
      style: {
        backgroundColor: `${colorVal}26`, // ~15% opacity
        color: colorVal,
        borderColor: `${colorVal}40`,
      },
      className: 'border',
    };
  }

  return {
    className: BADGE_PRESET_CLASSES[colorVal] ?? 'bg-slate-100 text-slate-600 border-slate-200 border',
  };
}

/** Styling and icon for a tag badge resolved from a tag name. */
export function getTagBadgeStyle(
  tags: Tag[],
  tagName: string,
  defaultIcon: string = 'local_offer'
): TagBadgeStyleResult {
  const matchedTag = findTagByName(tags, tagName);
  if (matchedTag) {
    return {
      ...getTagColorStyle(matchedTag.color),
      icon: matchedTag.icon || defaultIcon,
    };
  }

  return {
    className: 'bg-slate-100 text-slate-600 border-slate-200 border',
    icon: defaultIcon,
  };
}

/** Styling for selectable tag pills (e.g., Create Note page). */
export function getSelectableTagStyle(colorVal: string, isSelected: boolean): TagStyleResult {
  if (!isSelected) {
    return {
      className: 'bg-surface-container-low text-on-surface-variant border-2 border-transparent hover:bg-surface-variant',
    };
  }

  if (colorVal.startsWith('#')) {
    return {
      style: {
        backgroundColor: `${colorVal}26`, // ~15% opacity
        color: colorVal,
        borderColor: `${colorVal}60`,
      },
      className: 'border-2',
    };
  }

  return {
    className:
      SELECTABLE_PRESET_CLASSES[colorVal] ??
      'border-2 bg-secondary-container text-on-secondary-container border-secondary/20',
  };
}

/** Tinted card styling derived from a note's primary tag (Dashboard Bento Grid). */
export function getTagCardStyle(tags: Tag[], primaryTag?: string): TagStyleResult {
  if (primaryTag) {
    const matchedTag = findTagByName(tags, primaryTag);
    if (matchedTag) {
      const colorVal = matchedTag.color;
      if (colorVal.startsWith('#')) {
        return {
          style: {
            backgroundColor: `${colorVal}14`, // ~8% opacity
            borderColor: `${colorVal}33`,     // ~20% opacity
            color: colorVal,
          },
          className: 'border',
        };
      }

      return {
        className: CARD_PRESET_CLASSES[colorVal] ?? 'bg-surface-container-high text-on-surface',
      };
    }
  }

  return { className: 'bg-surface-container-high text-on-surface' };
}
