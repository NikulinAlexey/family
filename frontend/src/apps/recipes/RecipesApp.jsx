import { useCallback, useEffect, useState } from "react";
import Header from "@/shared/ui/Header.jsx";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";
import ConfirmModal from "@/shared/ui/ConfirmModal.jsx";
import { apiRequest } from "@/shared/api/client.js";
import { useAuth } from "@/app/AuthContext.jsx";
import RecipeModal from "./components/RecipeModal.jsx";
import "./scss/recipes.scss";

export default function RecipesApp() {
  const { familyId } = useAuth();
  const [recipes, setRecipes] = useState([]);
  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [onlyFavorite, setOnlyFavorite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState(null);
  const [deleteId, setDeleteId] = useState(null);

  const refresh = useCallback(async () => {
    if (!familyId) return;
    const data = await apiRequest(`/families/${familyId}/recipes`, {
      query: { search: submittedSearch, only_favorite: String(onlyFavorite), limit: 100 },
    });
    setRecipes(data.items);
  }, [familyId, submittedSearch, onlyFavorite]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    refresh().catch(requestError => {
      if (active) setError(requestError.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [refresh]);

  const saveRecipe = async payload => {
    setError("");
    try {
      await apiRequest(
        editor?.id ? `/families/${familyId}/recipes/${editor.id}` : `/families/${familyId}/recipes`,
        { method: editor?.id ? "PATCH" : "POST", body: payload },
      );
      await refresh();
      setEditor(null);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const removeRecipe = async () => {
    try {
      await apiRequest(`/families/${familyId}/recipes/${deleteId}`, { method: "DELETE" });
      setDeleteId(null);
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <>
      <Header
        title="Рецепты"
        description="Любимые блюда, проверенные идеи и вдохновение для ужина."
        actions={(
          <Button variant="primary" className="btn--text-md" onClick={() => setEditor({})} aria-label="Добавить рецепт" title="Добавить рецепт">
            <Icon name="plus" size={18} /> <span className="btn__label">Добавить рецепт</span>
          </Button>
        )}
      />
      <main className="page__main">
        <div className="page__scroll">
          <div className="container recipes">
            <div className="recipes__toolbar">
              <form className="recipes__search" onSubmit={event => {
                event.preventDefault();
                setSubmittedSearch(search.trim());
              }}>
                <input
                  className="form-input recipes__search-input"
                  type="text"
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                  placeholder="Найти рецепт"
                  aria-label="Поиск рецептов"
                />
                <Button type="submit">Найти</Button>
              </form>
              <Button variant={onlyFavorite ? "primary" : "default"} aria-pressed={onlyFavorite} onClick={() => setOnlyFavorite(value => !value)}>
                <Icon name="star" size={17} /> Избранное
              </Button>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            {loading && <div className="loading"><span className="spinner" /><span className="loading__text">Загрузка</span></div>}
            {!loading && !recipes.length && (
              <p className="empty">
                {submittedSearch || onlyFavorite ? "По вашему запросу ничего не найдено" : "Рецептов пока нет. Добавьте первый через кнопку в шапке."}
              </p>
            )}
            <div className="recipes__grid">
              {recipes.map(recipe => (
                <button type="button" className="recipe-card" key={recipe.id} onClick={() => setEditor(recipe)}>
                  <span className="recipe-card__top">
                    <h2 className="recipe-card__title">{recipe.title}</h2>
                    {recipe.is_favorite && <span className="recipe-card__favorite">Избранное</span>}
                  </span>
                  {recipe.description && <span className="recipe-card__description">{recipe.description}</span>}
                  <span className="recipe-card__meta">
                    {recipe.cooking_minutes !== null && <span className="recipe-card__meta-item">{recipe.cooking_minutes} мин</span>}
                    {recipe.servings !== null && <span className="recipe-card__meta-item">{recipe.servings} порций</span>}
                    <span className="recipe-card__meta-item">{recipe.ingredients.length} ингредиентов</span>
                  </span>
                  {!!recipe.tags.length && <span className="recipe-card__tags">{recipe.tags.map(tag => `#${tag}`).join(" ")}</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>
      {editor && (
        <RecipeModal
          recipe={editor.id ? editor : null}
          error={error}
          onSave={saveRecipe}
          onCancel={() => setEditor(null)}
          onAskDelete={() => {
            setDeleteId(editor.id);
            setEditor(null);
          }}
        />
      )}
      {deleteId && (
        <ConfirmModal
          title="Удалить рецепт?"
          text="Это действие нельзя отменить."
          onConfirm={removeRecipe}
          onCancel={() => setDeleteId(null)}
        />
      )}
    </>
  );
}
