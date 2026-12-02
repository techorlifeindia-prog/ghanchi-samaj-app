// [GSA-COM-F-CT-01: Global Confirmation Dialog Context Provider]
import React, { createContext, useContext, useState, useCallback, useRef, ReactNode } from 'react';
import { ConfirmModal, ConfirmVariant } from '../components/common/ConfirmModal';
import { useLanguage } from './LanguageContext';

export interface ConfirmOptions {
  title?: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: ConfirmVariant;
}

interface ConfirmContextType {
  confirmAction: (options?: ConfirmOptions) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextType | undefined>(undefined);

export const ConfirmProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { language } = useLanguage();
  const [modalState, setModalState] = useState<(ConfirmOptions & { isOpen: boolean })>({ isOpen: false });
  const resolverRef = useRef<((value: boolean) => void) | null>(null);

  const confirmAction = useCallback(
    (options: ConfirmOptions = {}): Promise<boolean> => {
      if (resolverRef.current) {
        resolverRef.current(false);
      }

      const variant: ConfirmVariant = options.variant || 'save';
      const isHi = language === 'hi';

      const defaults: Record<ConfirmVariant, { title: string; message: string; confirmText: string }> = {
        save: {
          title: isHi ? 'क्या आप सुरक्षित करना चाहते हैं?' : 'Confirm Save?',
          message: isHi
            ? 'क्या आपने सभी जानकारी जाँच ली है? पुष्टि करने पर यह विवरण सुरक्षित हो जाएगा।'
            : 'Please verify your details. Confirming will save these changes.',
          confirmText: isHi ? 'हाँ, सुरक्षित करें' : 'Yes, Save',
        },
        delete: {
          title: isHi ? 'क्या आप हटाना चाहते हैं?' : 'Confirm Delete?',
          message: isHi
            ? 'यह जानकारी स्थायी रूप से हटा दी जाएगी। क्या आप आगे बढ़ना चाहते हैं?'
            : 'This item will be permanently removed. Do you want to continue?',
          confirmText: isHi ? 'हाँ, हटाएं' : 'Yes, Delete',
        },
        info: {
          title: isHi ? 'पुष्टि करें' : 'Please Confirm',
          message: isHi ? 'क्या आप यह कार्य जारी रखना चाहते हैं?' : 'Do you want to proceed with this action?',
          confirmText: isHi ? 'हाँ, आगे बढ़ें' : 'Yes, Proceed',
        },
      };

      setModalState({
        isOpen: true,
        variant,
        title: options.title || defaults[variant].title,
        message: options.message || defaults[variant].message,
        confirmText: options.confirmText || defaults[variant].confirmText,
        cancelText: options.cancelText || (isHi ? 'रद्द करें' : 'Cancel'),
      });

      return new Promise<boolean>((resolve) => {
        resolverRef.current = resolve;
      });
    },
    [language]
  );

  const handleClose = (confirmed: boolean) => {
    setModalState((prev) => ({ ...prev, isOpen: false }));
    if (resolverRef.current) {
      resolverRef.current(confirmed);
      resolverRef.current = null;
    }
  };

  return (
    <ConfirmContext.Provider value={{ confirmAction }}>
      {children}
      <ConfirmModal
        isOpen={modalState.isOpen}
        title={modalState.title || ''}
        message={modalState.message || ''}
        confirmText={modalState.confirmText || 'OK'}
        cancelText={modalState.cancelText || 'Cancel'}
        variant={modalState.variant || 'save'}
        onConfirm={() => handleClose(true)}
        onCancel={() => handleClose(false)}
      />
    </ConfirmContext.Provider>
  );
};

export const useConfirm = (): ConfirmContextType => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error('useConfirm must be used within a ConfirmProvider');
  }
  return ctx;
};
