/*
 * The icon each kind of resource shows wherever the design ideas list resources (Home, Get
 * resources and the pickers), matching the tabs and menu entries that show those kinds: the open
 * book for Bible texts, with a check for commentaries and with text for enhanced resources, the
 * dictionary book for dictionaries, and omega for source language texts.
 */
import { BookA, BookOpen, BookOpenCheck, BookOpenText, type LucideIcon, Omega } from 'lucide-react';
import type { UnifiedItemType } from './home-unified.component';

/** `type`'s icon; the open book for any kind without one of its own. */
export function resourceTypeIcon(type: UnifiedItemType): LucideIcon {
  switch (type) {
    case 'CommentaryResource':
      return BookOpenCheck;
    case 'EnhancedResource':
      return BookOpenText;
    case 'DictionaryResource':
      return BookA;
    case 'SourceLanguageResource':
      return Omega;
    default:
      return BookOpen;
  }
}
