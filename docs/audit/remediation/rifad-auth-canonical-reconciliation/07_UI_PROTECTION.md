# UI Protection

Per owner constraints, **no** redesign of:

- Header, Navbar, Footer, logos
- ListingCard, homepage composition
- Account Center page layout / navigation chrome
- Admin dashboard shell
- AI assistant widget

Changes limited to **auth and phone/password fields** inside `AuthView`, dashboard completion/settings blocks, and Account Center settings password copy (removed erroneous 12-char client gate for standard users).