# Collaborate — native iOS client (reference source, NOT compiled)

<p align="center"><img src="../../assets/brand/dev-tools-avatar.svg" alt="Dev Tools Avatar" width="72" height="72"></p>

<p align="center"><a href="../../assets/brand/README.md#dev-tools-avatar-contact-card-lifeline">Dev Tools Avatar Contact Card (Lifeline)</a></p>

`CollaborateApp.swift` is a single-file SwiftUI v5 prototype for a
Liquid Glass-style Dev Guild chat UI (iOS 17+, native glass on iOS 26).
It has **not been compiled** in this repository, and it is not the
supported mobile path. It is not connected to backend auth, messaging,
or uploads.

The free mobile path is the web app's PWA: open
[collaborate-asciidoc.vercel.app](https://collaborate-asciidoc.vercel.app)
or [collaborate-asciidoc.fly.dev](https://collaborate-asciidoc.fly.dev)
in iPhone Safari and use **Add to Home Screen**. See
[`docs/DEPLOYMENT.md`](../../docs/DEPLOYMENT.md) and
[`docs/v5-integration-plan.md`](../../docs/v5-integration-plan.md).

## Scope (current)

This reference is limited to the chat UI, not a full App Store product:

- glass-style navigation
- solid message bubbles
- a glass composer (`GlassEffectContainer` / `glassEffect()` on iOS 26,
  `.regularMaterial` fallback when Reduce Transparency is on or on iOS 17–25)
- a translucent attachment sheet
- a plugin / persona list (personas grant no permissions)
- adaptive photo controls
- system, light, and dark appearances
- reduced motion, reduced transparency, and increased contrast

## Trying it in Xcode

To try it: create an iOS App (SwiftUI) project in Xcode with the iOS 26 SDK,
add `CollaborateApp.swift`, and build against a simulator or device. Until
someone does that here, treat compile and runtime behavior as **UNVERIFIED**.
