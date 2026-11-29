/**
 * Elementos del feed RSS del blog (Req. 17.6).
 *
 * Función pura: recibe los Articulos publicados y devuelve los elementos del
 * feed ordenados por fecha de publicación descendente, con el enlace canónico
 * absoluto de cada artículo.
 */
import { sortArticles } from './blog';
import { articlePath } from './content-integrity';
import { canonicalUrl } from './seo';

export interface RssArticleInput {
  id: string;
  data: {
    titulo: string;
    extracto: string;
    categoria: string;
    fechaPublicacion: Date;
  };
}

export interface RssItem {
  title: string;
  description: string;
  link: string;
  pubDate: Date;
  categories: string[];
}

export function buildRssItems(articles: readonly RssArticleInput[]): RssItem[] {
  return sortArticles(articles).map((a) => ({
    title: a.data.titulo,
    description: a.data.extracto,
    link: canonicalUrl(articlePath(a.id)),
    pubDate: a.data.fechaPublicacion,
    categories: [a.data.categoria],
  }));
}
