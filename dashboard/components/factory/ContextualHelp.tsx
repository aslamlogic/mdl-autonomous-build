'use client';

/**
 * ContextualHelp, HelpTip & TermLabel
 * -----------------------------------
 * Help & documentation primitives. Supports Nielsen #10 (Help &
 * documentation) and #2 (plain language with explanations on demand).
 *
 *  - <HelpTip>          inline (?) icon with a tooltip explanation
 *  - <TermLabel>        renders a friendly label with a tooltip showing the
 *                       technical term + description
 *  - <ContextualHelp>   a slide-out side panel (Sheet) with rich help content
 */

import * as React from 'react';
import { HelpCircle, BookOpen } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { term } from '@/lib/terminology';

/* ------------------------------------------------------------------ */
/* HelpTip — small (?) icon with tooltip                              */
/* ------------------------------------------------------------------ */
interface HelpTipProps {
  content: React.ReactNode;
  className?: string;
  /** Accessible label for the trigger button */
  label?: string;
}

export function HelpTip({ content, className, label = 'More information' }: HelpTipProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className={cn(
            'inline-flex h-4 w-4 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            className
          )}
        >
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs text-xs leading-relaxed">{content}</TooltipContent>
    </Tooltip>
  );
}

/* ------------------------------------------------------------------ */
/* TermLabel — friendly label + tooltip with technical term & desc    */
/* ------------------------------------------------------------------ */
interface TermLabelProps {
  /** Key into the terminology dictionary (e.g. "P0_ARBITRATION") */
  termKey: string;
  /** Show the technical term in small muted text next to the label */
  showTechnical?: boolean;
  className?: string;
}

export function TermLabel({ termKey, showTechnical = false, className }: TermLabelProps) {
  const t = term(termKey);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            'inline-flex cursor-help items-center gap-1 border-b border-dotted border-muted-foreground/40',
            className
          )}
          tabIndex={0}
        >
          {t.label}
          {showTechnical && t.technical && (
            <span className="font-mono text-[10px] text-muted-foreground">({t.technical})</span>
          )}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs text-xs leading-relaxed">
        {t.technical && (
          <p className="mb-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            {t.technical}
          </p>
        )}
        <p>{t.description}</p>
      </TooltipContent>
    </Tooltip>
  );
}

/* ------------------------------------------------------------------ */
/* ContextualHelp — slide-out side panel                              */
/* ------------------------------------------------------------------ */
export interface HelpSection {
  heading: string;
  body: React.ReactNode;
}

interface ContextualHelpProps {
  title: string;
  intro?: React.ReactNode;
  sections: HelpSection[];
  /** Optional custom trigger; defaults to a Help button */
  trigger?: React.ReactNode;
  /** Side the panel slides in from */
  side?: 'left' | 'right';
}

export function ContextualHelp({
  title,
  intro,
  sections,
  trigger,
  side = 'right',
}: ContextualHelpProps) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        {trigger ?? (
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Open help panel"
          >
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Help
          </button>
        )}
      </SheetTrigger>
      <SheetContent side={side} className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" aria-hidden="true" />
            {title}
          </SheetTitle>
          {intro && (
            <SheetDescription asChild>
              <div className="text-sm text-muted-foreground">{intro}</div>
            </SheetDescription>
          )}
        </SheetHeader>
        <div className="mt-6 space-y-6">
          {sections.map((s, i) => (
            <section key={i} className="space-y-1.5">
              <h3 className="text-sm font-semibold">{s.heading}</h3>
              <div className="text-sm leading-relaxed text-muted-foreground">{s.body}</div>
            </section>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
