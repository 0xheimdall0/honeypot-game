# Installing Honeypot on the iPhone

SideStore must already work, as set up for Nightfab. If it doesn't, follow
[Nightfab's guide](https://github.com/0xheimdall0/nightfab/blob/main/docs/INSTALL.md), part 1.

"SideStore VPN on" means: Wi-Fi on, other VPNs off, the SideStore tunnel on in WireGuard,
and EMProxy started.

## Install

1. Turn the SideStore VPN on.
2. Open this link in Safari. It adds the Honeypot source to SideStore:
   `sidestore://source?url=https://raw.githubusercontent.com/0xheimdall0/honeypot-game/main/altstore/source.json`
3. Open Honeypot in that source and install it.

The link needs the GitHub repo to be public. With a private repo, download `Honeypot.ipa` from
the release while signed in to GitHub, then in SideStore open **My Apps**, tap **+** and pick it.

A free Apple Account allows 3 sideloaded apps. SideStore, Nightfab and Honeypot use all three.

## Update and refresh

- Update from SideStore. **Never delete the app to update it:** that deletes the save.
- Refresh once a week in **My Apps**, because the signature lasts 7 days.
- If the app expired, don't delete it. Refresh it, and the save is still there.
