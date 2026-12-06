# Prompt outline (Buzz plugin)

Adds a **Prompt outline** button to every chat's header. It opens a side tab listing every
message you sent in that chat, numbered and oldest first, so you can scan a session at a glance.

- Small icons on a prompt show the artifacts the replies to it produced (image, video, document, diagram, code, file), using the Artifacts plugin's rules; a number shows when there are several. Click an icon to jump to the first one.
- Chips under the search box filter by artifact type: pick one or more to see only the prompts whose replies produced any of them. They combine with the text search; Clear resets them.
- Click a prompt to jump to it in the chat (thread replies open their thread).
- Type in the filter box to narrow the list; Enter jumps to the first match.
- Opening the outline reads the whole chat, so numbers and search cover the entire session. A chat longer than Buzz holds in memory (about 8 MB) shows bullets instead and says the list is partial.

Thread replies are included when they are in the chat's history.

## Install

In Buzz: **Settings → Plugins → Manage plugins → Add**, then add from Git with
`raunaqgupta/buzz-prompt-outline-plugin`. Or ask your Buzz agent to install it from that repository.
