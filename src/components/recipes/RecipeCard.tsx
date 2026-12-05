import React, { useState, useRef } from 'react';
import { FadeImage } from '../layout/FadeImage';
import { categoryLabel } from '../../data/categories';
import { DIFFICULTY_LABELS } from '../../utils/recipeDifficulty';
import { DifficultyDots } from './DifficultyPicker';
import type { Recipe } from '../../types/recipe';
import { isRecipeNew } from '../../types/recipe';
import { useRecipes } from '../../context/RecipeContext';
import { Heart, Check, ShoppingCart, Clock } from 'lucide-react';
import { formatCookingTime, formatRecipeTitle } from '../../utils/formatters';
import { categoryIcon } from './categoryIcon';
import { coverFocusStyle } from '../../utils/coverFocus';

interface RecipeCardProps {
  recipe: Recipe;
  onClick: (recipe: Recipe) => void;
  onToggleFavorite?: (id: string) => void;
  onShareRecipe?: (recipe: Recipe) => void;
  /** Returns false if the recipe wasn't added right away, e.g. while a question is shown. */
  onAddToShoppingList?: (recipe: Recipe) => boolean;
  isInShoppingList?: boolean;
  /** A low row with a small photo to the left and the text to the right */
  compact?: boolean;
  /** A square photo with the name below it, for the grid */
  grid?: boolean;
  /** One of the first cards on the screen: its picture is fetched before the others */
  priority?: boolean;
}

export const RecipeCard = React.memo<RecipeCardProps>(
  ({ recipe, onClick, onToggleFavorite, onAddToShoppingList, isInShoppingList, compact, grid, priority }) => {
    // Only access context if onToggleFavorite was not provided by parent
    const recipesContext = useRecipes();
    const toggleFav = onToggleFavorite || recipesContext.toggleFavorite;
    const [addedToCart, setAddedToCart] = useState<boolean>(false);

    const handleCardClick = () => {
      onClick(recipe);
    };

    const handleHeartClick = (e: React.MouseEvent) => {
      e.stopPropagation();
      toggleFav(recipe.id);
    };

    const touchStartPosRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);

    const handleTouchStart = (e: React.TouchEvent) => {
      if (e.touches.length > 0) {
        touchStartPosRef.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
          moved: false,
        };
      }
    };

    const handleTouchMove = (e: React.TouchEvent) => {
      if (!touchStartPosRef.current || e.touches.length === 0) return;
      const dx = Math.abs(e.touches[0].clientX - touchStartPosRef.current.x);
      const dy = Math.abs(e.touches[0].clientY - touchStartPosRef.current.y);
      // If finger moved more than 8px in any direction, user is scrolling!
      if (dx > 8 || dy > 8) {
        touchStartPosRef.current.moved = true;
      }
    };

    const handleTouchEnd = (e: React.TouchEvent) => {
      if (touchStartPosRef.current?.moved) {
        e.stopPropagation();
      }
    };

    const handleShoppingClick = (e: React.MouseEvent) => {
      e.stopPropagation();
      // If finger moved during touch gesture (scrolling), cancel click immediately
      if (touchStartPosRef.current?.moved) {
        touchStartPosRef.current = null;
        return;
      }
      touchStartPosRef.current = null;

      if (onAddToShoppingList) {
        if (!onAddToShoppingList(recipe)) return;
      } else {
        if (recipe.ingredients && recipe.ingredients.length > 0) {
          recipesContext.addIngredientsToShoppingList(
            recipe.ingredients,
            recipe.title,
            true
          );
        }
      }
      setAddedToCart(true);
      setTimeout(() => setAddedToCart(false), 2000);
    };

    // One line: category (with its icon; in the list the icon only) · time (with a clock) · difficulty (with its bars) · source · new.
    // Parts that do not fit are left out whole (they wrap to a hidden second line), so a part is
    // never cut in the middle.
    const renderMeta = (onPhoto: boolean, compactRow = false) => {
      const CategoryIcon = categoryIcon(recipe.category);
      const icon = `inline-block w-3.5 h-3.5 ${compactRow ? 'mr-0.5' : 'mr-1'} align-[-2px]`;
      const parts: React.ReactNode[] = [
        // In the list there is room for the category's icon only, so the difficulty fits
        categoryLabel(recipe.category) ? (
          compactRow ? (
            <span key="category" role="img" aria-label={categoryLabel(recipe.category)} title={categoryLabel(recipe.category)}>
              <CategoryIcon className="inline-block w-3.5 h-3.5 align-[-2px]" aria-hidden="true" />
            </span>
          ) : (
            <React.Fragment key="category">
              <CategoryIcon className={icon} aria-hidden="true" />
              {categoryLabel(recipe.category)}
            </React.Fragment>
          )
        ) : '',
        <React.Fragment key="time">
          <Clock className={icon} aria-hidden="true" />
          {formatCookingTime(recipe.prepTimeMinutes, recipe.cookTimeMinutes)}
        </React.Fragment>,
        recipe.difficulty ? (
          <span key="difficulty" className={`inline-flex items-baseline ${compactRow ? 'gap-0.5' : 'gap-1'}`}>
            <DifficultyDots level={recipe.difficulty} light={onPhoto} />
            {DIFFICULTY_LABELS[recipe.difficulty]}
          </span>
        ) : '',
        isRecipeNew(recipe) ? <span key="new" className={onPhoto ? 'text-emerald-200' : 'text-emerald-700'}>Ny</span> : '',
      ].filter(Boolean);
      return parts.map((part, i) => (
        <span key={i} className="whitespace-nowrap">
          {i > 0 && (compactRow ? '\u2009·\u2009' : '\u00a0·\u00a0')}
          {part}
        </span>
      ));
    };

    const cartLabel = addedToCart
      ? 'Receptet tillagt i inköpslistan'
      : isInShoppingList
      ? 'Receptet finns i inköpslistan, tryck för att lägga till igen'
      : 'Lägg till receptet i inköpslistan';

    if (compact) {
      return (
        <div
          onClick={handleCardClick}
          style={{ contentVisibility: 'auto', containIntrinsicSize: '80px' }}
          className="flex items-center gap-2.5 py-2.5 border-b border-[#EBE7DF] cursor-pointer active:bg-stone-100/70"
        >
          <div className="relative w-16 h-14 rounded-xl overflow-hidden bg-stone-100 shrink-0">
            <FadeImage
              src={recipe.coverImageUrl} style={coverFocusStyle(recipe.coverFocus)}
              alt=""
              size="thumb"
              priority={priority}
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover"
            />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-serif text-[15px] font-bold text-stone-900 leading-snug line-clamp-2">
              {formatRecipeTitle(recipe.title)}
            </h3>
            <p className="mt-0.5 text-xs leading-4 h-4 text-stone-500 flex flex-wrap overflow-hidden">
              {renderMeta(false, true)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleHeartClick}
            className="w-10 h-11 -mr-1 flex items-center justify-center text-stone-400 active:scale-110 transition-transform touch-manipulation shrink-0"
            aria-label={recipe.isFavorite ? 'Ta bort favorit' : 'Lägg till som favorit'}
          >
            <Heart className={`w-5 h-5 ${recipe.isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
          </button>
          <button
            type="button"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onClick={handleShoppingClick}
            className="relative w-10 h-11 -mr-2 flex items-center justify-center text-stone-500 active:scale-110 transition-transform touch-manipulation shrink-0"
            aria-label={cartLabel}
          >
            {addedToCart ? <Check className="w-5 h-5 stroke-[2.5] text-[#284235]" /> : <ShoppingCart className="w-5 h-5" />}
            {isInShoppingList && !addedToCart && (
              <span className="absolute top-2.5 right-1.5 w-2 h-2 bg-emerald-500 rounded-full" />
            )}
          </button>
        </div>
      );
    }

    if (grid) {
      return (
        <div onClick={handleCardClick} className="group min-w-0 cursor-pointer">
          <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-stone-100 active:scale-[0.985] transition-transform">
            <FadeImage
              src={recipe.coverImageUrl} style={coverFocusStyle(recipe.coverFocus)}
              alt=""
              size="tile"
              priority={priority}
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-black/25 to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/25 to-transparent pointer-events-none" />
            <button
              type="button"
              onClick={handleHeartClick}
              className="absolute top-0 right-0 w-11 h-11 flex items-center justify-center text-white active:scale-110 transition-transform touch-manipulation drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)]"
              aria-label={recipe.isFavorite ? 'Ta bort favorit' : 'Lägg till som favorit'}
            >
              <Heart className={`w-[18px] h-[18px] ${recipe.isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
            </button>
            <button
              type="button"
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onClick={handleShoppingClick}
              className="absolute bottom-0 right-0 w-11 h-11 flex items-center justify-center text-white active:scale-110 transition-transform touch-manipulation drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)]"
              aria-label={cartLabel}
            >
              {addedToCart ? <Check className="w-[18px] h-[18px] stroke-[2.5]" /> : <ShoppingCart className="w-[18px] h-[18px]" />}
              {isInShoppingList && !addedToCart && (
                <span className="absolute top-2.5 right-2 w-2 h-2 bg-emerald-400 rounded-full" />
              )}
            </button>
          </div>
          <h3 className="mt-1.5 font-serif text-[15px] font-bold text-stone-900 leading-snug line-clamp-2">
            {formatRecipeTitle(recipe.title)}
          </h3>
          <p className="mt-0.5 text-xs leading-4 h-4 text-stone-500 flex flex-wrap overflow-hidden">
            {renderMeta(false, true)}
          </p>
        </div>
      );
    }

    return (
      <div
        onClick={handleCardClick}
        style={{ contentVisibility: 'auto', containIntrinsicSize: '300px' }}
        className="group relative aspect-[16/9] md:aspect-[1/1] w-full rounded-2xl overflow-hidden cursor-pointer active:scale-[0.985] transition-transform"
      >
        <FadeImage
          src={recipe.coverImageUrl} style={coverFocusStyle(recipe.coverFocus)}
          alt={recipe.title}
          size="card"
          priority={priority}
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover group-hover:scale-105"
        />

        {/* Mjuk botten-gradient så att bilden förblir ljus och aptitretande */}
        <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/75 via-black/30 via-45% to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/25 to-transparent pointer-events-none" />

        {/* Favorite: a plain white heart on the photo */}
        <button
          type="button"
          onClick={handleHeartClick}
          className="absolute top-1.5 right-1.5 w-11 h-11 flex items-center justify-center text-white active:scale-110 transition-transform touch-manipulation z-10 drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)]"
          aria-label={recipe.isFavorite ? 'Ta bort favorit' : 'Lägg till som favorit'}
        >
          <Heart className={`w-5 h-5 ${recipe.isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
        </button>

        {/* Name, and below it one line: category · time · difficulty · source · new */}
        <div className="absolute bottom-0 inset-x-0 p-4 sm:p-5 pr-14 sm:pr-16 flex flex-col justify-end z-10">
          <h3 className="font-serif text-lg md:text-xl font-bold text-white leading-snug tracking-tight drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)] line-clamp-2">
            {formatRecipeTitle(recipe.title)}
          </h3>
          <p className="mt-1 text-[13px] leading-5 h-5 text-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)] flex flex-wrap overflow-hidden">
            {renderMeta(true)}
          </p>
        </div>

        {/* Add to the shopping list: a plain white cart, a dot when it is already there */}
        <button
          type="button"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onClick={handleShoppingClick}
          className="absolute bottom-2 right-2 w-11 h-11 flex items-center justify-center text-white active:scale-110 transition-transform touch-manipulation z-20 drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)]"
          aria-label={cartLabel}
        >
          {addedToCart ? <Check className="w-5 h-5 stroke-[2.5]" /> : <ShoppingCart className="w-5 h-5" />}
          {isInShoppingList && !addedToCart && (
            <span className="absolute top-2 right-1.5 w-2 h-2 bg-emerald-400 rounded-full" />
          )}
        </button>
      </div>
    );
  },
  (prevProps, nextProps) => {
    return (
      prevProps.recipe.id === nextProps.recipe.id &&
      prevProps.priority === nextProps.priority &&
      prevProps.recipe.isFavorite === nextProps.recipe.isFavorite &&
      prevProps.recipe.title === nextProps.recipe.title &&
      prevProps.recipe.coverImageUrl === nextProps.recipe.coverImageUrl &&
      JSON.stringify(prevProps.recipe.coverFocus) === JSON.stringify(nextProps.recipe.coverFocus) &&
      prevProps.recipe.notes === nextProps.recipe.notes &&
      prevProps.recipe.category === nextProps.recipe.category &&
      prevProps.recipe.subcategory === nextProps.recipe.subcategory &&
      prevProps.recipe.subcategories === nextProps.recipe.subcategories &&
      prevProps.recipe.cookTimeMinutes === nextProps.recipe.cookTimeMinutes &&
      prevProps.recipe.updatedAt === nextProps.recipe.updatedAt &&
      prevProps.onClick === nextProps.onClick &&
      prevProps.onToggleFavorite === nextProps.onToggleFavorite &&
      prevProps.onShareRecipe === nextProps.onShareRecipe &&
      prevProps.onAddToShoppingList === nextProps.onAddToShoppingList &&
      prevProps.isInShoppingList === nextProps.isInShoppingList &&
      prevProps.compact === nextProps.compact &&
      prevProps.grid === nextProps.grid &&
      prevProps.recipe.difficulty === nextProps.recipe.difficulty
    );
  }
);
RecipeCard.displayName = 'RecipeCard';
