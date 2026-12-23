import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { useState } from 'react';
import { SerializedEditorState } from 'lexical';
import { Editor } from './editor';
import { htmlToEditorState, editorStateToHtml } from './editor-utils';

const meta: Meta<typeof Editor> = {
  title: 'Advanced/Editor',
  component: Editor,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="tw:max-w-2xl tw:bg-background tw:p-4">
        <Story />
      </div>
    ),
  ],
  argTypes: {
    placeholder: { control: 'text' },
  },
  args: {
    onClear: fn(),
  },
};

export default meta;

type Story = StoryObj<typeof Editor>;

export const Default: Story = {
  args: {
    placeholder: 'Start typing...',
  },
};

export const WithCustomPlaceholder: Story = {
  args: {
    placeholder: 'Enter your comment here...',
  },
};

/**
 * This story demonstrates the Editor component being populated with HTML content that has been
 * converted to the editor's internal format. This shows the full round-trip conversion: HTML →
 * Editor State → (user edits) → Editor State → HTML
 */
export const WithHtmlContent: StoryObj = {
  render: () => {
    const originalHtml = `<p>This is a note with <b>bold text</b> and <i>italic text</i>.</p><p>It also has <u>underlined</u> and <s>strikethrough</s> text.</p><p>This is a <color name="red">paragraph</color> with some <language name="es-015-vaidika">Paratext</language> <strikethrough>specific</strikethrough> tags</p>`;
    // Storybook render functions don't look like React components, so hooks must be called with this disable
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [editorState, setEditorState] = useState<SerializedEditorState>(
      htmlToEditorState(originalHtml),
    );
    // Storybook render functions don't look like React components, so hooks must be called with this disable
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [htmlOutput, setHtmlOutput] = useState<string>('');

    const handleChange = (newState: SerializedEditorState) => {
      setEditorState(newState);
      setHtmlOutput(editorStateToHtml(newState));
    };

    return (
      <div className="tw:space-y-4">
        <div className="tw:space-y-2">
          <h3 className="tw:text-lg tw:font-semibold">Editor with Pre-populated HTML Content</h3>
          <p className="tw:text-sm tw:text-muted-foreground">
            The editor below is populated with HTML that has been converted to editor format. You
            can edit it, and see the HTML output below.
          </p>
        </div>
        <div className="tw:rounded-md tw:border tw:border-border">
          <Editor
            editorSerializedState={editorState}
            onSerializedChange={handleChange}
            placeholder="Type something..."
          />
        </div>
        <div className="tw:space-y-2">
          <h4 className="tw:text-sm tw:font-semibold">HTML Output:</h4>
          <p className="tw:overflow-x-auto tw:rounded-md tw:border tw:border-border tw:bg-muted tw:p-3 tw:text-xs">
            {htmlOutput || '(Edit the content above to see HTML output)'}
          </p>
        </div>
        <div className="tw:space-y-2">
          <h4 className="tw:text-sm tw:font-semibold">Original HTML Input:</h4>
          <p className="tw:overflow-x-auto tw:rounded-md tw:border tw:border-border tw:bg-muted tw:p-3 tw:text-xs">
            {originalHtml}
          </p>
        </div>
      </div>
    );
  },
};

/** Keyboard focus in the text area draws the ring around the whole bordered editor */
export const FocusRingOnContainer: Story = {
  tags: ['test'],
  args: { placeholder: 'Start typing...' },
  play: async ({ canvasElement }) => {
    const textArea = within(canvasElement).getByRole('textbox');
    const container = canvasElement.querySelector<HTMLElement>('.pr-twp.tw\\:rounded-lg');
    if (!container) throw new Error('Expected the bordered editor container');
    const settledBoxShadow = async () => {
      await new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      });
      await Promise.all(container.getAnimations().map((animation) => animation.finished));
      return getComputedStyle(container).boxShadow;
    };

    await expect(await settledBoxShadow()).not.toContain('0px 0px 0px 3px');

    // The formatting toolbar comes before the text area in tab order
    const tabUntilTextArea = async (stepsLeft: number): Promise<void> => {
      if (stepsLeft === 0 || document.activeElement === textArea) return;
      await userEvent.tab();
      await tabUntilTextArea(stepsLeft - 1);
    };
    await tabUntilTextArea(10);
    await expect(textArea).toHaveFocus();
    await expect(textArea.matches(':focus-visible')).toBe(true);
    await expect(await settledBoxShadow()).toContain('0px 0px 0px 3px');
  },
};
