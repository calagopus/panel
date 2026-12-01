import { createContext, useContext, useEffect } from 'react';

interface FooterVisibilityContextType {
  hideFooter: () => () => void;
}

export const FooterVisibilityContext = createContext<FooterVisibilityContextType | undefined>(undefined);

export const useHideFooter = (hidden = true) => {
  const context = useContext(FooterVisibilityContext);

  useEffect(() => {
    if (!hidden || !context) return;

    return context.hideFooter();
  }, [hidden, context]);
};
