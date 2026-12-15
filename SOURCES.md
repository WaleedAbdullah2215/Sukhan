# The Sukhan reading edition

The additional texts, dictionary selections and derived Roman readings in public/edition-data.mjs are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

* [Divan](https://github.com/anas-rashid/divan-data) by Anas Rashid and [Urdu Wikisource contributors](https://ur.wikisource.org/) supplied the public-domain ghazals, author names and dates. Each shair links to its source work. Sukhan selected two-line stanzas, normalized spacing and removed duplicates.
* [Wiktionary contributors](https://en.wiktionary.org/) via [Kaikki](https://kaikki.org/dictionary/Urdu/index.html) supplied Urdu headwords, senses and romanizations. Sukhan selected glosses, shortened etymologies, adapted spelling, and supplied additional reading hints. Each dictionary entry links to the original page and its history.

Roman readings are assembled automatically. Unmarked vowels and homographs can be ambiguous. Theme filters use word associations. Vocabulary notes give word senses, not full translations.

To rebuild, place divan.db and the Kaikki Urdu JSONL as urdu.jsonl in a temporary directory. Run the command below from the project root and pass that directory to the build script.

```sh
node --input-type=module -e "import{words,poems,references}from'./public/catalog.mjs';const originals=a=>a.filter(x=>!x.archive).map(x=>x.urdu);console.log(JSON.stringify({words:originals(words),poems:originals([...poems,...references])}))" > /tmp/edited.json
python3 scripts/edition/source.py /tmp
```

The curated rotation draws on [Rekhta’s most-read ghazals of 2026](https://www.rekhta.org/shayari/top-100-ghazals-of-2026/). The list identifies works, not ratings of their individual lines.
