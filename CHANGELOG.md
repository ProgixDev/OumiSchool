# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **Session History Drawer:** Slide-out drawer (from left) showing all past AI conversations for the current role
  - Tap a session to load its full message history
  - Swipe left to delete a session
  - "Nouvelle conversation" button to start fresh
  - Active session highlighted with role accent color
  - Relative timestamps and message counts per session
- **New Chat Button (+):** Header button to start a fresh conversation without opening the drawer
- **Menu Button:** Header hamburger icon to open the session history drawer

### Fixed

- **AI Chat Privacy:** `listSessions` API hook now passes the user's role, ensuring only same-role sessions are returned
- **Logout Cleanup:** AI context slice (messages, context, typing state) fully resets on logout via `extraReducers` listening to the `logout` action
