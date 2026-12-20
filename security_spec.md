# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **User Profile Ownership**: A `/users/{userId}` document may only be read, created, updated, or deleted by the authenticated user whose `request.auth.uid == userId` and `ownerId == userId`.
2. **Custom Bot Authorship**: A `/bots/{botId}` document must have `creatorId == request.auth.uid` on creation and cannot have `creatorId` or `createdAt` modified on update. Public bots (`isPublic == true`) may be listed/read; private bots (`isPublic == false`) may only be read by `creatorId`.
3. **Chat Session Isolation**: A `/chats/{chatId}` document belongs strictly to `ownerId == request.auth.uid`. Non-owners cannot `get`, `list`, `create`, `update`, or `delete`.
4. **Master Gate on Messages**: A `/chats/{chatId}/messages/{messageId}` document cannot exist or be read/written unless the parent `/chats/{chatId}` exists and `parent.ownerId == request.auth.uid`.
5. **Temporal & Volumetric Integrity**: All `createdAt` and `updatedAt` fields must match `request.time`. All string fields and array lengths are strictly bounded (`<= 3000` for system prompts, `<= 8000` for messages, `<= 128` for IDs).

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Write**: Creating `/bots/bot_1` without `request.auth`.
2. **Unverified Email Write**: Creating `/bots/bot_1` with `email_verified: false`.
3. **Identity Spoofing on Bot**: Creating `/bots/bot_1` with `creatorId: "other_uid"`.
4. **Shadow Field Injection on Profile**: Creating `/users/uid_1` with extra key `isAdmin: true`.
5. **ID Poisoning**: Creating `/bots/!invalid*id$` or a 200-char document ID.
6. **Private Bot Leakage**: Reading `/bots/private_bot` where `isPublic == false` and `creatorId != request.auth.uid`.
7. **Blanket Chat Listing**: Querying `/chats` without scoping to `ownerId == request.auth.uid`.
8. **Cross-Tenant Message Injection**: Creating `/chats/victim_chat/messages/msg_1` where parent chat `ownerId != request.auth.uid`.
9. **Timestamp Forgery**: Creating `/chats/c1` with client-backdated `createdAt` (`!= request.time`).
10. **Immutable Field Mutation**: Updating `/bots/bot_1` to change `creatorId` or `createdAt`.
11. **Oversized Denial-of-Wallet Payload**: Creating a message with 25,000-character `content`.
12. **Unbounded Tag Array / Type Poisoning**: Creating `/bots/bot_1` with 25 tags or numeric tag `[123]`.
