/**
 * This file was automatically generated on installation of the Shadcn/Lexical editor. The default
 * location of this file has been changed to integrate better with our project structure.
 *
 * Original file location: src/components/editor/editor-hooks/use-modal.tsx
 *
 * Shadcn/Lexical Editor Documentation: https://shadcn-editor.vercel.app/docs/
 */

import { ReactNode, useCallback, useMemo, useState } from 'react';

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/shadcn-ui/dialog';

// CUSTOM: Added the optional closeButtonLabel argument to showModal. The modal's close button uses
// it as its screen-reader name and tooltip, so the caller that supplies the (localized) title can
// localize that button too; DialogContent's own default is English.
export function useEditorModal(): [
  ReactNode | undefined,
  (title: string, showModal: (onClose: () => void) => ReactNode, closeButtonLabel?: string) => void,
] {
  const [modalContent, setModalContent] = useState<
    | {
        closeOnClickOutside: boolean;
        content: ReactNode;
        title: string;
        closeButtonLabel: string | undefined;
      }
    | undefined
  >(undefined);

  const onClose = useCallback(() => {
    setModalContent(undefined);
  }, []);

  const modal = useMemo(() => {
    if (modalContent === undefined) {
      return undefined;
    }
    const { title, content, closeButtonLabel } = modalContent;
    return (
      <Dialog open onOpenChange={onClose}>
        <DialogContent closeButtonLabel={closeButtonLabel}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          {content}
        </DialogContent>
      </Dialog>
    );
  }, [modalContent, onClose]);

  const showModal = useCallback(
    (
      title: string,
      getContent: (onClose: () => void) => ReactNode,
      closeButtonLabel?: string,
      closeOnClickOutside = false,
    ) => {
      setModalContent({
        closeOnClickOutside,
        content: getContent(onClose),
        title,
        closeButtonLabel,
      });
    },
    [onClose],
  );

  return [modal, showModal];
}
