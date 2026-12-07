// Tuning numbers for the game world. Pure data, no React.

/** Size of the visible screen in world pixels (the canvas scales to fit). */
export const VIEW_W = 960;
export const VIEW_H = 640;

/** Size of the whole world. The camera follows the player. */
export const WORLD_W = 1800;
export const WORLD_H = 1200;

/** Real seconds per game month while nothing is paused. */
export const MONTH_SECONDS = 20;

export const PLAYER_SPEED = 230;
export const PLAYER_R = 14;
export const INTERACT_RANGE = 80;

/** Enemies start slower than you and speed up, so they always catch you eventually. */
export const ENEMY_START_SPEED = 140;
export const ENEMY_ACCEL = 30;
export const ENEMY_MAX_SPEED = 320;
export const ENEMY_SPAWN_DISTANCE = 420;
export const ENEMY_TOUCH_DISTANCE = 34;

/** Hearts = runway. 6 hearts × 4 months = 24 months shown. */
export const HEART_COUNT = 6;
export const MONTHS_PER_HEART = 4;

/** Customers follow you as a trail of little people. */
export const CUSTOMERS_PER_FOLLOWER = 10;
export const MAX_FOLLOWERS = 30;
export const FOLLOWER_SPACING = 7; // trail points between followers
