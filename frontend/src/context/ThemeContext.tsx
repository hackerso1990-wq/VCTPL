import React, { createContext, useContext, useEffect, useState } from 'react';

export type Theme = 'dark' | 'light';
export type Direction = 'rtl' | 'ltr';

interface ThemeContextType {
  theme: Theme;
  direction: Direction;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
  toggleDirection: () => void;
  setDirection: (direction: Direction) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    const savedTheme = localStorage.getItem('vctp_theme') as Theme | null;
    if (savedTheme === 'light' || savedTheme === 'dark') {
      return savedTheme;
    }
    return 'dark';
  });

  const [direction, setDirectionState] = useState<Direction>(() => {
    const savedDir = localStorage.getItem('vctp_direction') as Direction | null;
    if (savedDir === 'rtl' || savedDir === 'ltr') {
      return savedDir;
    }
    return 'rtl';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
    localStorage.setItem('vctp_theme', theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('dir', direction);
    root.setAttribute('lang', direction === 'rtl' ? 'ar' : 'en');
    localStorage.setItem('vctp_direction', direction);
  }, [direction]);

  const toggleTheme = () => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
  };

  const toggleDirection = () => {
    setDirectionState((prev) => (prev === 'rtl' ? 'ltr' : 'rtl'));
  };

  const setDirection = (newDir: Direction) => {
    setDirectionState(newDir);
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        direction,
        toggleTheme,
        setTheme,
        toggleDirection,
        setDirection,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
