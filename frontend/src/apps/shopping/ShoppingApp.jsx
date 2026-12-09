import { useCallback, useEffect, useState } from "react";
import Header from "@/shared/ui/Header.jsx";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";
import ConfirmModal from "@/shared/ui/ConfirmModal.jsx";
import { apiRequest } from "@/shared/api/client.js";
import { useAuth } from "@/app/AuthContext.jsx";
import CatalogEditor from "./components/CatalogEditor.jsx";
import ShoppingWizard from "./components/ShoppingWizard.jsx";
import ShoppingList from "./components/ShoppingList.jsx";
import "./shopping.scss";

export default function ShoppingApp() {
  const { familyId } = useAuth();
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [mode, setMode] = useState("catalog");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [clearConfirm, setClearConfirm] = useState(false);

  const refresh = useCallback(async () => {
    if (!familyId) {
      setCategories([]);
      setItems([]);
      setLoading(false);
      return;
    }
    const [catalog, list] = await Promise.all([
      apiRequest(`/families/${familyId}/shopping/catalog`),
      apiRequest(`/families/${familyId}/shopping/list`),
    ]);
    setCategories(catalog.categories);
    setItems(list.items);
  }, [familyId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setMode("catalog");
    refresh().catch(requestError => {
      if (active) setError(requestError.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [refresh]);

  const startWizard = () => {
    setError("");
    setMode("wizard");
  };

  const saveCatalog = async payload => {
    setError("");
    try {
      const catalog = await apiRequest(`/families/${familyId}/shopping/catalog`, { method: "PUT", body: payload });
      setCategories(catalog.categories);
      setEditorOpen(false);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const finishShopping = async selectedItems => {
    setError("");
    try {
      const list = await apiRequest(`/families/${familyId}/shopping/list`, {
        method: "PUT",
        body: { items: selectedItems },
      });
      setItems(list.items);
      setMode("list");
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const toggleItem = async itemId => {
    const previousItems = items;
    const updatedItems = items.map(item => item.id === itemId ? { ...item, checked: !item.checked } : item);
    setItems(updatedItems);
    setError("");
    try {
      const list = await apiRequest(`/families/${familyId}/shopping/list`, {
        method: "PUT",
        body: { items: updatedItems },
      });
      setItems(list.items);
    } catch (requestError) {
      setItems(previousItems);
      setError(requestError.message);
    }
  };

  const clearList = async () => {
    setError("");
    try {
      await apiRequest(`/families/${familyId}/shopping/list`, { method: "DELETE" });
      setItems([]);
      setClearConfirm(false);
    } catch (requestError) {
      setClearConfirm(false);
      setError(requestError.message);
    }
  };

  const actions = mode === "catalog" ? (
    <>
      {items.length > 0 && <Button className="btn--text-md" onClick={() => setMode("list")}><Icon name="shopping-cart" size={18} /><span className="btn__label">Мой список ({items.length})</span></Button>}
      <Button variant="primary" className="btn--text-md" onClick={startWizard} disabled={loading || !categories.length}>
        <Icon name="check" size={18} /><span className="btn__label">Составить список покупок</span>
      </Button>
    </>
  ) : mode === "list" ? (
    <>
      <Button className="btn--text-md" onClick={() => setMode("catalog")}>Общий список</Button>
      <Button variant="primary" className="btn--text-md" onClick={startWizard}>Составить новый список</Button>
    </>
  ) : null;

  return (
    <>
      <Header title="Покупки" actions={actions} />
      <main className="page__main">
        <div className="page__scroll">
          <div className="container shopping">
            {!familyId && <p className="empty">Выберите семью в меню аккаунта</p>}
            {loading && <div className="loading"><span className="spinner" /><span className="loading__text">Загрузка</span></div>}

            {!loading && mode === "catalog" && familyId && (
              <section className="shopping-catalog">
                <header className="shopping-catalog__header">
                  <div>
                    <h2>Список продуктов</h2>
                  </div>
                  <Button onClick={() => setEditorOpen(true)}><Icon name="plus" size={18} />Изменить категории и продукты</Button>
                </header>
                {error && <p className="form-error" role="alert">{error}</p>}
                <div className="shopping-catalog__grid">
                  {categories.map(category => (
                    <section className="shopping-catalog__category" key={category.id}>
                      <h3>{category.name}</h3>
                      <ul>
                        {category.items.map(item => <li key={item.id}>{item.name}</li>)}
                        {!category.items.length && <li className="shopping-catalog__empty">Продуктов пока нет</li>}
                      </ul>
                    </section>
                  ))}
                </div>
              </section>
            )}

            {!loading && mode === "wizard" && (
              <ShoppingWizard categories={categories} error={error} onFinish={finishShopping} onCancel={() => setMode("catalog")} />
            )}

            {!loading && mode === "list" && (
              <ShoppingList items={items} error={error} onToggle={toggleItem} onClear={() => setClearConfirm(true)} onStart={startWizard} />
            )}
          </div>
        </div>
      </main>
      {editorOpen && <CatalogEditor categories={categories} error={error} onSave={saveCatalog} onCancel={() => setEditorOpen(false)} />}
      {clearConfirm && (
        <ConfirmModal
          title="Очистить список покупок?"
          text="Все выбранные позиции будут удалены. Общий список продуктов сохранится."
          onConfirm={clearList}
          onCancel={() => setClearConfirm(false)}
        />
      )}
    </>
  );
}
