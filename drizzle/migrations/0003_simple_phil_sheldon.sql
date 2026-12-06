ALTER TABLE `site_content` ADD `show_announcement` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `site_content` ADD `show_featured_collections` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `site_content` ADD `show_categories` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `site_content` ADD `show_best_sellers` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `site_content` ADD `show_new_arrivals` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `site_content` ADD `show_brand_story` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `site_content` ADD `show_craftsmanship` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `site_content` ADD `show_instagram_gallery` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `site_content` ADD `home_seo_title_en` text;--> statement-breakpoint
ALTER TABLE `site_content` ADD `home_seo_title_ar` text;--> statement-breakpoint
ALTER TABLE `site_content` ADD `home_seo_description_en` text;--> statement-breakpoint
ALTER TABLE `site_content` ADD `home_seo_description_ar` text;--> statement-breakpoint
ALTER TABLE `site_content` ADD `products_seo_title_en` text;--> statement-breakpoint
ALTER TABLE `site_content` ADD `products_seo_title_ar` text;--> statement-breakpoint
ALTER TABLE `site_content` ADD `products_seo_description_en` text;--> statement-breakpoint
ALTER TABLE `site_content` ADD `products_seo_description_ar` text;--> statement-breakpoint
ALTER TABLE `site_content` ADD `collections_seo_title_en` text;--> statement-breakpoint
ALTER TABLE `site_content` ADD `collections_seo_title_ar` text;--> statement-breakpoint
ALTER TABLE `site_content` ADD `collections_seo_description_en` text;--> statement-breakpoint
ALTER TABLE `site_content` ADD `collections_seo_description_ar` text;--> statement-breakpoint
ALTER TABLE `site_content` ADD `about_seo_title_en` text;--> statement-breakpoint
ALTER TABLE `site_content` ADD `about_seo_title_ar` text;--> statement-breakpoint
ALTER TABLE `site_content` ADD `about_seo_description_en` text;--> statement-breakpoint
ALTER TABLE `site_content` ADD `about_seo_description_ar` text;--> statement-breakpoint
ALTER TABLE `site_content` ADD `contact_seo_title_en` text;--> statement-breakpoint
ALTER TABLE `site_content` ADD `contact_seo_title_ar` text;--> statement-breakpoint
ALTER TABLE `site_content` ADD `contact_seo_description_en` text;--> statement-breakpoint
ALTER TABLE `site_content` ADD `contact_seo_description_ar` text;--> statement-breakpoint
ALTER TABLE `store_settings` ADD `brand_description_en` text;--> statement-breakpoint
ALTER TABLE `store_settings` ADD `brand_description_ar` text;--> statement-breakpoint
ALTER TABLE `store_settings` ADD `favicon_media_id` text REFERENCES media_assets(id) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `store_settings` ADD `og_media_id` text REFERENCES media_assets(id) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `store_settings` ADD `tiktok_url` text;--> statement-breakpoint
ALTER TABLE `store_settings` ADD `facebook_url` text;--> statement-breakpoint
ALTER TABLE `store_settings` ADD `seo_title_en` text;--> statement-breakpoint
ALTER TABLE `store_settings` ADD `seo_title_ar` text;--> statement-breakpoint
ALTER TABLE `store_settings` ADD `seo_description_en` text;--> statement-breakpoint
ALTER TABLE `store_settings` ADD `seo_description_ar` text;