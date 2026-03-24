# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Resource activity endpoint for tutors to see who accessed their resources
- Resource activity endpoint for admins
- Admin file serving endpoint with download support
- Batch loading of activity data when tutors list their own resources

### Changed

- Simplified resource types to document, video, and interactive
- Tutor resource listing no longer runs unnecessary entitlement checks
- Version set to 0.1.0

### Removed

- Audio, image, and other resource types
- Upload rules for removed resource types
