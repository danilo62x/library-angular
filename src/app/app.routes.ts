import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  // Autenticação (layout em branco) — casada antes dos shells de layout
  {
    path: 'login',
    loadComponent: () => import('./pages/public/login.component').then((m) => m.LoginPageComponent),
  },
  {
    path: 'registro',
    loadComponent: () => import('./pages/public/register.component').then((m) => m.RegisterPageComponent),
  },

  // Área do bibliotecário (guardada, layout com sidebar)
  {
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () => import('./components/layout/app-layout.component').then((m) => m.AppLayoutComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/app/dashboard.component').then((m) => m.DashboardPageComponent),
      },
      {
        path: 'circulacao',
        loadComponent: () =>
          import('./pages/app/circulation.component').then((m) => m.CirculationPageComponent),
      },
      {
        path: 'acervo',
        loadComponent: () => import('./pages/app/collection.component').then((m) => m.CollectionPageComponent),
      },
      {
        path: 'obra/:id',
        loadComponent: () => import('./pages/app/work-admin.component').then((m) => m.WorkAdminPageComponent),
      },
      {
        path: 'leitores',
        loadComponent: () => import('./pages/app/readers.component').then((m) => m.ReadersPageComponent),
      },
      {
        path: 'reservas',
        loadComponent: () => import('./pages/app/holds.component').then((m) => m.HoldsPageComponent),
      },
      {
        path: 'multas',
        loadComponent: () => import('./pages/app/fines.component').then((m) => m.FinesPageComponent),
      },
      {
        path: 'relatorios',
        loadComponent: () => import('./pages/app/reports.component').then((m) => m.ReportsPageComponent),
      },
      {
        path: 'configuracoes',
        loadComponent: () => import('./pages/app/settings.component').then((m) => m.SettingsPageComponent),
      },
    ],
  },

  // Site público
  {
    path: '',
    loadComponent: () =>
      import('./components/layout/public-layout.component').then((m) => m.PublicLayoutComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/public/home.component').then((m) => m.HomePageComponent),
      },
      {
        path: 'acervo',
        loadComponent: () => import('./pages/public/catalog.component').then((m) => m.CatalogPageComponent),
      },
      {
        path: 'obra/:slug',
        loadComponent: () => import('./pages/public/work.component').then((m) => m.WorkPageComponent),
      },
      {
        path: 'minha-estante',
        loadComponent: () => import('./pages/public/my-shelf.component').then((m) => m.MyShelfPageComponent),
      },
      {
        path: 'como-funciona',
        loadComponent: () =>
          import('./pages/public/how-it-works.component').then((m) => m.HowItWorksPageComponent),
      },
    ],
  },

  // 404
  {
    path: '**',
    loadComponent: () => import('./pages/app/not-found.component').then((m) => m.NotFoundPageComponent),
  },
];
