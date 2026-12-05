import { useEffect } from 'react';
import type React from 'react';
import type { Recipe, TabType } from '../types/recipe';

export function useHistorySync(
  setActiveTabState: React.Dispatch<React.SetStateAction<TabType>>,
  setRecipes: React.Dispatch<React.SetStateAction<Recipe[]>>,
  setSelectedRecipe: React.Dispatch<React.SetStateAction<Recipe | null>>
) {
  // Synchronize browser history (HTML5 History API) with app navigation & Android back button
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const validTabs: TabType[] = ['recipes', 'mealplan', 'shopping', 'settings'];
    const searchTab = new URLSearchParams(window.location.search).get('tab');
    const initialHash = window.location.hash.replace(/^#/, '');
    const initialTab = (searchTab && validTabs.includes(searchTab as TabType))
      ? (searchTab as TabType)
      : (validTabs.includes(initialHash as TabType) ? (initialHash as TabType) : 'recipes');

    if (!window.history.state || window.history.state.app !== 'receptapp') {
      window.history.replaceState(
        { app: 'receptapp', tab: initialTab, recipeId: null },
        '',
        initialTab === 'recipes' ? window.location.pathname : `#${initialTab}`
      );
    }

    const handlePopState = (event: PopStateEvent) => {
      // If the entry we navigated to is marked as a modal, modal hooks will handle it
      if (event.state?.receptAppModal) {
        return;
      }

      const state = event.state;
      if (state && state.app === 'receptapp') {
        if (state.tab && validTabs.includes(state.tab)) {
          setActiveTabState(state.tab);
        }

        if (state.recipeId) {
          setRecipes((currentRecipes) => {
            const found = currentRecipes.find((r) => r.id === state.recipeId);
            if (found) {
              setSelectedRecipe(found);
            }
            return currentRecipes;
          });
        } else {
          setSelectedRecipe(null);
        }
      } else {
        setSelectedRecipe(null);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);
}
