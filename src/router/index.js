import { createRouter, createWebHistory } from "vue-router";
import { useTillStore } from "@/store/modules/till";
import { useUserStore } from "@/store/modules/user";
import { useGenericsStore } from "@/store/modules/generics";
import { retrieveCurrentTill } from "@/api/modules/tills";

export const routes = [
  {
    path: "",
    name: "App",
    redirect: () => {
      let role = null;
      try {
        const stored = localStorage.getItem("user-info");
        role = stored ? JSON.parse(stored)?.role : null;
      } catch (_) {
        // Ignorar error de parsing en localStorage
      }
      if (role === "MOZO") return { name: "WaiterMode" };
      if (role === "COCINERO") return { name: "KdsBoard" };
      return { name: "Dashboard" };
    },
    component: () => import("@/layout/LayoutIndex.vue"),
    meta: {
      requiresAuth: true,
    },
    children: [
      {
        path: "dashboard",
        name: "Dashboard",
        component: () => import("@/views/Dashboard/DashboardIndex.vue"),
      },
      {
        path: "/customer",
        name: "Customer",
        meta: {
          requiredPerm: "view_customer",
        },
        component: () => import("@/views/Customer/CustomerIndex.vue"),
      },
      {
        path: "/birthday",
        name: "Cums",
        component: () => import("@/views/Cums/CumsIndex.vue"),
      },
      {
        path: "/anulate",
        name: "Anulate",
        component: () => import("@/views/Anulate/ViewAnulate.vue"),
      },
      {
        // FLZ-REP-03: "Mermas" ahora vive dentro de "Anulaciones y mermas" (/anulate?view=waste).
        path: "/waste",
        name: "Waste",
        redirect: (to) => ({ name: "Anulate", query: { ...to.query, view: "waste" } }),
      },
      {
        // FLZ-REP-06: cortesías, consumo interno e IGV de retiros.
        path: "/free-operations",
        name: "FreeOperations",
        meta: {
          requiredPerm: "view_free_operations_report",
        },
        component: () => import("@/views/FreeOperations/FreeOperationsIndex.vue"),
      },
      {
        path: "/orders",
        name: "Orders",
        meta: {
          requiredPerm: "view_order",
        },
        component: () => import("@/views/Order/OrderIndex.vue"),
      },
      {
        path: "/sales",
        name: "Sales",
        meta: {
          requiredPerm: "view_sale",
        },
        component: () => import("@/views/Sale/SaleIndex.vue"),
      },
      {
        path: "/menus",
        name: "Menu",
        meta: {
          requiredPerm: "view_menu",
        },
        component: () => import("@/views/Menu/MenuIndex.vue"),
      },
      {
        path: "/combos",
        name: "Combo",
        meta: {
          requiredPerm: "view_combo",
        },
        component: () => import("@/views/Combo/ComboIndex.vue"),
      },
      {
        path: "/reports",
        name: "Reports",
        meta: {
          requiredPerm: "view_sale", // ajustar si existe un permiso específico de reportes
        },
        component: () => import("@/views/Reports/ReportsIndex.vue"),
        children: [
          {
            path: "products-sold",
            name: "ProductsSoldReport",
            component: () =>
              import("@/views/Reports/components/ProductsSold.vue"),
          },
          {
            path: "cash-flow",
            name: "CashFlowReport",
            component: () =>
              import("@/views/Reports/components/CashReport.vue"),
          },
          {
            path: "sales-by-date",
            name: "SalesByDateReport",
            component: () =>
              import("@/views/Reports/components/SalesByDate.vue"),
          },
          {
            path: "sales-detailed",
            name: "SalesDetailedReport",
            component: () =>
              import("@/views/Reports/components/SalesDetailed.vue"),
          },
          {
            path: "sales-record",
            name: "SalesRecordReport",
            component: () =>
              import("@/views/Reports/components/SalesRecord.vue"),
          },
        ],
      },
      {
        path: "/credits",
        name: "Credits",
        component: () => import("@/views/Sale/SaleCredits.vue"),
      },
      {
        path: "/free-sale",
        name: "FreeSale",
        component: () => import("@/views/Sale/FreeSale.vue"),
      },
      {
        path: "/till",
        name: "Till",
        redirect: { name: "CurrentTill" },
        component: () => import("@/views/Till/CurrentTillIndex.vue"),
        children: [
          {
            path: "",
            name: "CurrentTill",
            meta: {
              requiredPerm: "view_tilldetails",
            },
            component: () => import("@/views/Till/CurrentTill.vue"),
            beforeEnter: async (to, from, next) => {
              const tillStore = useTillStore();
              await retrieveCurrentTill()
                .then((response) => {
                  if (response.status === 200) {
                    tillStore.currentTillID = response.data.id;
                    tillStore.currentTillOrders = response.data.orders_count;
                  }
                })
                .catch((error) => {
                  if (error.response.status === 404) {
                    tillStore.currentTillID = null;
                    tillStore.currentTillOrders = 0;
                  }
                });
              tillStore.currentTillID !== null
                ? next()
                : next({ name: "TillList" });
            },
          },
          {
            path: "till-list",
            name: "TillList",
            meta: {
              requiredPerm: "view_till",
            },
            component: () => import("@/views/Till/TillList.vue"),
          },
          {
            path: ":till",
            name: "TillDetails",
            meta: {
              requiredPerm: "view_tilldetails",
            },
            component: () => import("@/views/Till/TillDetails.vue"),
          },
        ],
      },
      {
        path: "/table",
        name: "Table",
        redirect: { name: "TableHome" },
        component: () => import("@/views/Table/TableIndex.vue"),
        meta: {
          requiresAuth: true,
        },
        beforeEnter: async (to, from, next) => {
          const tillStore = useTillStore();
          const userStore = useUserStore();
          if (userStore.user?.role === "MOZO") {
            if (to.name === "TableHome") {
              next({ name: "WaiterMode" });
              return;
            }
            // Mozo accediendo a TakeOrder (delivery/llevar) o subrutas permitidas
            next();
            return;
          }
          await retrieveCurrentTill()
            .then((response) => {
              if (response.status === 200) {
                tillStore.currentTillID = response.data.id;
                tillStore.currentTillOrders = response.data.orders_count;
              }
            })
            .catch((error) => {
              if (error.response && error.response.status === 404) {
                tillStore.currentTillID = null;
                tillStore.currentTillOrders = 0;
              }
            });
          tillStore.currentTillID !== null
            ? next()
            : next({ name: "TillList" });
        },
        children: [
          {
            name: "TableHome",
            path: "",
            meta: { requiredPerm: "view_table" },
            component: () => import("@/views/Table/components/TableHome.vue"),
          },
          {
            name: "TakeOrder",
            path: "take-order",
            meta: { requiredPerm: "take_away_order", onlyWaiter: true },
            redirect: { name: "CategoriesOrder" },
            component: () =>
              import("@/views/Order/components/TakeOrderLayout.vue"),
            children: [
              {
                name: "CategoriesOrder",
                path: "order-items",
                meta: { requiredPerm: "take_away_order", onlyWaiter: true },
                component: () =>
                  import("@/views/Table/components/CategoriesList.vue"),
              },
              {
                name: "CategoriesOrderItems",
                path: "order-items/:category_id",
                meta: { requiredPerm: "take_away_order", onlyWaiter: true },
                component: () =>
                  import("@/views/Order/components/CategoriesItem.vue"),
              },
            ],
          },
          {
            name: "TableOrder",
            path: ":table",
            meta: {
              requiredPerm: "view_order",
            },
            redirect: { name: "ProductCategories" },
            component: () =>
              import("@/views/Table/components/TableOrderLayout.vue"),
            children: [
              {
                name: "ProductCategories",
                path: "product-categories",
                component: () =>
                  import("@/views/Table/components/CategoriesList.vue"),
              },
              {
                name: "CategoriesItems",
                path: "product-categories/:category",
                component: () =>
                  import("@/views/Table/components/CategoriesItems.vue"),
              },
              {
                name: "TablePayment",
                path: "payment",
                component: () =>
                  import("@/views/Table/components/TablePayment.vue"),
              },
            ],
          },
        ],
      },
      {
        path: "/product",
        name: "Product",
        meta: {
          requiredPerm: "view_product",
        },
        component: () => import("@/views/Product/ProductIndex.vue"),
      },
      {
        path: "/shopping",
        name: "Shopping",
        component: () => import("@/views/Shopping/ShoppingIndex.vue"),
      },
      {
        path: "/supplier",
        name: "Supplier",
        meta: {
          requiredPerm: "view_supplier",
        },
        component: () => import("@/views/Supplier/SupplierIndex.vue"),
      },
      {
        path: "/supplies",
        name: "Supplies",
        meta: {
          requiredPerm: "view_supplies",
        },
        component: () => import("@/views/Supplies/SuppliesIndex.vue"),
      },
      {
        path: "/kardex",
        name: "Kardex",
        redirect: { name: "KardexHome" },
        meta: {
          requiredPerm: "view_kardex",
        },
        component: () => import("@/views/Kardex/KardexIndex.vue"),
        children: [
          {
            path: "",
            name: "KardexHome",
            component: () =>
              import("@/views/Kardex/components/KardexBySupply.vue"),
          },
          {
            path: ":list",
            name: "KardexList",
            component: () => import("@/views/Kardex/components/KardexList.vue"),
            beforeEnter: (to, from) => {
              if (
                !["products", "supplies"].some(
                  (option) => option === to.params.list,
                )
              ) {
                return from.path === "/" ? { name: "Dashboard" } : false;
              }
            },
          },
        ],
      },
      {
        path: "/settings",
        name: "Settings",
        redirect: { name: "HomeSettings" },
        component: () => import("@/views/Settings/index.vue"),
        beforeEnter: async (to, from, next) => {
          const userStore = useUserStore();
          if (!userStore.user.role || userStore.user.role === "ADMINISTRADOR") {
            next();
          } else {
            next(from.path === "/" ? { name: "Dashboard" } : false);
          }
        },
        children: [
          {
            name: "HomeSettings",
            path: "",
            component: () =>
              import("@/views/Settings/components/HomeSettings.vue"),
          },
          {
            name: "GeneralSettings",
            path: "general-settings",

            component: () =>
              import("@/views/Settings/components/GeneralSettings.vue"),
          },
          {
            name: "BusinessSettings",
            path: "business-settings",
            meta: {
              requiredPerm: "view_business",
            },
            component: () =>
              import("@/views/Settings/components/BusinessSettings.vue"),
          },
          {
            name: "DocumentCounters",
            path: "document-counters",
            component: () =>
              import("@/views/Settings/components/DocumentCounters.vue"),
          },
          {
            name: "AdvancedSettings",
            path: "advanced-settings",

            component: () =>
              import("@/views/Settings/components/AdvancedSettings.vue"),
          },
          {
            name: "UserSettings",
            path: "user-settings",
            meta: {
              requiredPerm: "view_user",
            },
            component: () =>
              import("@/views/Settings/components/UserSettings.vue"),
          },
          {
            name: "ConsultationSunat",
            path: "consultation-sunat",
            component: () =>
              import("@/views/Settings/components/ConsultationSunat.vue"),
          },
          {
            name: "KioskPromotions",
            path: "kiosk-promotions",
            component: () =>
              import("@/views/Settings/components/KioskPromotions.vue"),
          },
        ],
      },
    ],
  },
  {
    path: "/login",
    name: "Login",
    component: () => import("@/views/login/LoginIndex.vue"),
    beforeEnter: async (to, from, next) => {
      const userStore = useUserStore();
      await userStore.checkAuthentication();
      if (!userStore.isAuthenticated) {
        next();
      } else {
        next({ name: userStore.user.role === "MOZO" ? "WaiterMode" : "App" });
      }
    },
  },
  {
    path: "/initial-setup",
    name: "InitialSetup",
    component: () => import("@/InitialSetup/InitialSetupIndex.vue"),
    meta: {
      requiresAuth: true,
    },
  },
  {
    path: "/waiter-mode",
    name: "WaiterMode",
    redirect: { name: "WHome" },
    component: () => import("@/WaiterMode/WaiterModeIndex.vue"),
    meta: {
      requiresAuth: true,
      onlyWaiter: true,
    },
    children: [
      {
        name: "WHome",
        path: "",
        component: () => import("@/views/Table/components/TableHome.vue"),
      },
      {
        name: "WOrder",
        path: ":table",
        redirect: { name: "WProductCategories" },
        component: () => import("@/views/Table/components/TableOrderLayout.vue"),
        children: [
          {
            name: "WProductCategories",
            path: "product-categories",
            component: () => import("@/views/Table/components/CategoriesList.vue"),
          },
          {
            name: "WCategoriesItems",
            path: "product-categories/:category",
            component: () => import("@/views/Table/components/CategoriesItems.vue"),
          },
          {
            name: "WTablePayment",
            path: "payment",
            component: () => import("@/views/Table/components/TablePayment.vue"),
          },
        ],
      },
    ],
  },
  {
    path: "/kds",
    name: "KdsBoard",
    component: () => import("@/views/Kds/KdsBoard.vue"),
    meta: {
      requiresAuth: true,
    },
  },
  {
    path: "/chef-mode",
    name: "CMode",
    redirect: { name: "KdsBoard" },
    meta: {
      requiresAuth: true,
    },
  },
  {
    path: "/:catchAll(.*)",
    name: "Page not found",
    redirect: "/",
    meta: { requireAuth: false },
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

router.beforeEach(async (to, from, next) => {
  const userStore = useUserStore();
  const genericsStore = useGenericsStore();
  genericsStore.updateDevice();
  await userStore.checkAuthentication();

  console.log("Navigating to:", to.name);
  console.log("User authenticated:", userStore.user);

  // Original authentication logic
  if (to.matched.some((record) => record.meta.requiresAuth)) {
    if (userStore.isAuthenticated) {
      // Redirigir roles restringidos a su interfaz dedicada si no están en ella
      const isOnlyWaiterRoute = to.matched.some((record) => record.meta.onlyWaiter);
      if (!isOnlyWaiterRoute) {
        if (userStore.user?.role === "MOZO") {
          next({ name: "WaiterMode" });
          return;
        } else if (userStore.user?.role === "COCINERO") {
          if (to.name !== "KdsBoard" && !to.matched.some((record) => record.name === "KdsBoard")) {
            next({ name: "KdsBoard" });
            return;
          }
        }
      }

      if (to.matched.some((record) => record.meta.requiredPerm)) {
        if (
          to.matched.some((record) =>
            userStore.hasPermission(record.meta.requiredPerm),
          )
        ) {
          next();
          return;
        } else {
          const fallback =
            userStore.user?.role === "MOZO"
              ? { name: "WaiterMode" }
              : userStore.user?.role === "COCINERO"
              ? { name: "KdsBoard" }
              : { name: "Dashboard" };
          next(fallback);
          return;
        }
      } else {
        next();
        return;
      }
    } else {
      next({ name: "Login" });
      return;
    }
  } else {
    next();
    return;
  }
});


// Los fallos al cargar una pantalla los atiende src/version/loadRecovery.js (HU-FLZ-ACT-008):
// se instala desde main.js y nunca recarga sin límite ni salta la barrera de operaciones.

export default router;

// Trigger Vite HMR
