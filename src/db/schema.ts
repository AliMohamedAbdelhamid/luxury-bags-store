import { relations } from "drizzle-orm";
import { account, rateLimit, session, user, verification } from "./schema/auth";
import {
  collections,
  mediaAssets,
  productCollections,
  productImages,
  products,
  productVariants,
} from "./schema/catalog";
import { infraChecks } from "./schema/infra";
import { siteContent, storeSettings } from "./schema/site";

export * from "./schema/infra";
export * from "./schema/auth";
export * from "./schema/catalog";
export * from "./schema/site";

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));

export const collectionRelations = relations(collections, ({ one, many }) => ({
  coverMedia: one(mediaAssets, {
    fields: [collections.coverMediaId],
    references: [mediaAssets.id],
    relationName: "collectionCoverMedia",
  }),
  bannerMedia: one(mediaAssets, {
    fields: [collections.bannerMediaId],
    references: [mediaAssets.id],
    relationName: "collectionBannerMedia",
  }),
  productLinks: many(productCollections),
}));

export const productRelations = relations(products, ({ many }) => ({
  collectionLinks: many(productCollections),
  variants: many(productVariants),
  images: many(productImages),
}));

export const productCollectionsRelations = relations(productCollections, ({ one }) => ({
  product: one(products, {
    fields: [productCollections.productId],
    references: [products.id],
  }),
  collection: one(collections, {
    fields: [productCollections.collectionId],
    references: [collections.id],
  }),
}));

export const productVariantRelations = relations(productVariants, ({ one, many }) => ({
  product: one(products, {
    fields: [productVariants.productId],
    references: [products.id],
  }),
  images: many(productImages),
}));

export const productImageRelations = relations(productImages, ({ one }) => ({
  product: one(products, {
    fields: [productImages.productId],
    references: [products.id],
  }),
  mediaAsset: one(mediaAssets, {
    fields: [productImages.mediaAssetId],
    references: [mediaAssets.id],
  }),
  variant: one(productVariants, {
    fields: [productImages.variantId],
    references: [productVariants.id],
  }),
}));

export const mediaAssetRelations = relations(mediaAssets, ({ many }) => ({
  productImages: many(productImages),
}));

export const schema = {
  infraChecks,
  user,
  session,
  account,
  verification,
  rateLimit,
  mediaAssets,
  collections,
  products,
  productCollections,
  productVariants,
  productImages,
  storeSettings,
  siteContent,
};
