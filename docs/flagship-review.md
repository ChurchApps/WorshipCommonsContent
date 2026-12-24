# First 100 songs for review

[The review list](flagship-review.tsv) contains 20 Spanish titles and 80 English titles from the published catalog on December 18, 2026. The first 20 slots prioritize Spanish. The remaining slots go to songs with the most listed resources, then the highest catalog rank. Only songs with chords, score and slides enter the pool.

All 100 detail records listed a chord chart, printable PDF, notation and slides. 60 listed a demo. 59 listed both a demo and accompaniment, counting the original accompaniment file as well as generated instrumentals. The local duration column comes from ffprobe on available source recordings. A blank means the local catalog lacked a matching file. These checks establish what is listed and what can be probed locally. They cannot certify vocal content, musical accuracy or permissions.

1. Start with the 59 rows with both audio columns marked yes. Check the recording grant separately from the composition and compare the sung lyrics with the chart and slides.
2. Play the chord changes against the score, check verse order and confirm that the backing track works without the lead vocal. Review the Spanish settings with a fluent singer.
3. In B1Admin’s Commons review screen, record only the published keys actually heard. The existing listening workflow decides Sunday-ready status.
4. For rows marked check, look for a newer upload before requesting a recording or an instrumental from the writer. Recheck rights and attribution when a file changes.

Regenerate a fresh inventory with `node tools/flagship-review.mjs > review-next.tsv` from the content repository. The optional first argument is a local JSON array from the published songs endpoint. The second is a directory of detail responses named by song ID with a .json extension. The tool only reads the catalog and never marks songs reviewed.
