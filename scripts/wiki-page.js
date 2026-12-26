'use strict';
const k = require('kolmafia')
const { sellCostEntries } = require('wiki_page_ordered_sell_cost.ash')
Object.assign(globalThis, k);

function commafyNumber(num) {
	return `${num}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function replaceElements(input) {
	return input
	.replace("<font color=blue>Cold Damage</font>", "{{element|Cold}}")
	.replace("<font color=gray>Spooky Damage</font>", "{{element|Spooky}}")
	.replace("<font color=green>Stench Damage</font>", "{{element|Stench}}")
	.replace("<font color=red>Hot Damage</font>", "{{element|Hot}}")
	.replace("<font color=blueviolet>Sleaze Damage</font>", "{{element|Sleaze}}")
	.replace("<font color=purple>Sleaze Damage</font>", "{{element|Sleaze}}")
	.replace("<font color=blue>Cold Spells</font>", "{{element|Cold|Spells}}")
	.replace("<font color=gray>Spooky Spells</font>", "{{element|Spooky|Spells}}")
	.replace("<font color=green>Stench Spells</font>", "{{element|Stench|Spells}}")
	.replace("<font color=red>Hot Spells</font>", "{{element|Hot|Spells}}")
	.replace("<font color=blueviolet>Sleaze Spells</font>", "{{element|Sleaze|Spells}}")
	.replace("<font color=purple>Sleaze Spells</font>", "{{element|Sleaze|Spells}}")
}

function replaceImage(image) {
	if (image === 'nopic.gif') {
		return 'nopic2.gif'
	}
	return image;
}

function makeTemplate(name, map, includeNewlines, data) {
	const n = includeNewlines ? '\n' : '';
	let t = '{{' + name;
	for (let [k, v] of map) {
		t += `${data ? '|' : ''}${n}${data ? '' : '|'}` + k + '=' + v;
	}
	t += (data ? `|${n}{{{1|}}}` : n) + '}}'
	return t;
}

function skill(id) {
	var sk = Skill.get(id);
	var page = visitUrl("desc_skill.php?whichskill=" + sk.id);
	var desc = page.match('<blockquote class=small>([^]+)</blockquote>')
	if (desc && desc.length > 1) {
		desc = desc[1]
	} else {
		desc = ''
	}
	var effect = page.match("<center><font color=blue size=2><b>([^]+?)</b></font></center>");
	if (effect && effect.length > 1) {
		effect = effect[1]
	} else {
		effect = ""
	}
	var type = ""
	if (sk.passive) {
		type = "Passive"
	} else if (sk.buff) {
		type = "Buff"
	} else if (sk.combat) {
		if (sk.spell) {
			type = "Combat Spell"
		} else {
			type = "Combat"
		}
	} else {
		type = "Noncombat";
	}
	
	var props = new Map();
	props.set('name', sk.name)
	props.set('image', replaceImage(sk.image));
	props.set('skillid', id);
	props.set('description', desc);
	if (effect != '') {
		props.set('effect', replaceElements(effect));
	}
	props.set('type', type);
	var mpcost = mpCost(sk);
	if (mpcost != 0) {
		props.set('mpcost', mpcost);
	}
	props.set('permable', Number(sk.permable));
	// props.set('once', 'day'); // TODO: guess we have to parse this from description?
	var sources = Item.all().filter(x => skillsModifier(x, "Conditional Skill (Equipped)").includes(sk) || skillsModifier(x, "Conditional Skill (Inventory)").includes(sk));
	props.set('source', sources.length > 0 ? sources.map(x => `[[${x}]]`).join(", ") : '[[AAAAAAAAAA]]');
	props.set('explain', '');
	props.set('usemsg', '');

	var wikiTitle = encodedWikiName(sk);
	
	var data_link = `https://wiki.kingdomofloathing.com/index.php?title=Data:${wikiTitle}&action=edit`;
	printHtml(`<a href="${data_link}">${data_link}</a>`)
	print();
	var text = makeTemplate('{{{format}}}', props, true, true);
	text = `<includeonly>${text}</includeonly><noinclude>{{{{FULLPAGENAME}}|format=skill/meta}}</noinclude>`
	printHtml(text.replace(/</g, '&lt;'));
	print();

	var link = `https://wiki.kingdomofloathing.com/index.php?title=${wikiTitle}&action=edit`
	printHtml(`<a href="${link}">${link}</a>`)
	print();
	var text = `{{skill}}`
	printHtml(text.replace(/</g, '&lt;'));
	print();
}

function itemObtainedFrom(it) {
	let ret = "";
	// which monsters drop this?
	const monsters = Monster.all().filter(m => itemDropsArray(m).some(x => x.drop == it))
	if (monsters.length > 0) {
		// and where do we find them?
		for (let monster of monsters) {
			const locations = Location.all().filter(x => Object.keys(getLocationMonsters(x)).some(x => x == monster.name))
			for (let location of locations) {
				ret += `;[[${location}]]\n:[[${monster}]]\n`
			}
		}
	}
	// any coinmasters sell it?
	const coinmasters = Coinmaster.all().filter(x => sellsItem(x, it));
	if (coinmasters.length > 0) {
		for (let cm of coinmasters) {
			const price = Object.values(sellCostEntries(cm, it)).map(x => [x.key, x.value]).map(x => `${commafyNumber(x[1])} [[${x[0]}]]${x[1] == 1 ? '' : 's'}`).join(", ");
			ret += `;Stores\n:[[${cm}]] (${price})\n`
		}
	}
	if (ret) {
		if (ret.endsWith('\n')) ret = ret.slice(0, -1)
		return ret;
	}
	return ";[[AAAAAAAAAAA]]\n:[[AAAAAAAAAA]]"
}

function item(id) {
	var it = Item.get(id);
	var page = visitUrl("desc_item.php?whichitem=" + it.descid);
	var desc = page.match("<blockquote>([^]+)<!-- itemid:");
	if (desc && desc.length > 1) {
		desc = desc[1]
	} else {
		print("Failed to find description");
		print(page)
		return;
	}
	var effect = page.match("<center><b><font color=blue>(.+?)</font></b></center>");
	if (effect && effect.length > 1) {
		effect = effect[1]
	} else {
		print("Failed to find effect");
		print(page)
		effect = ""
	}
	
	var props = new Map();
	var usableProps = new Map();
	let usable = it.usable;
	props.set('name', it.name);
	props.set('plural', it.plural);
	props.set('image', replaceImage(it.image));
	props.set('itemid', id);
	props.set('descid', it.descid);
	props.set('desc', desc);
	// this doesn't match food or booze, for which we use mafia's type
	const typeMatch = page.match('<br>Type: <b>([^<]+)</b>')
	const mafiaType = itemType(it);
	let type = typeMatch && typeMatch.length > 1 ? typeMatch[1] : mafiaType
	if (type.endsWith(' (decent)')) {
		type = type.slice(0, -9);
	}
	if (type != '') {
		props.set('type', type);
	}
	if (it.skill != Skill.get("none")) {
		props.set('skill', it.skill.name)
	}
	if (getPower(it) != 0) {
		props.set('power', getPower(it))
	}
	if (type.startsWith("weapon") || type.startsWith("ranged weapon")) {
		props.set('powertype', 'Damage')
	}
	if (type == 'off-hand item (shield)') {
		const dr = numericModifier(it, Modifier.get("Damage Reduction"));
		props.set('power', dr);
		props.set('powertype', 'Damage Reduction');
	}
	var statReqMatch = page.match("<br>(Muscle|Mysticality|Moxie) Required: <b>(\\d+)</b>");
	if (statReqMatch) {
		props.set('stat', statReqMatch[1]);
		props.set('statreq', statReqMatch[2]);
	}
	if (type == 'food') {
		usable = true;
		props.set('quality', it.quality || '!')
		props.set('size', it.fullness)
		if (it.levelreq != 1) {
			props.set('level', it.levelreq)
		}
		if (it.notes != null && it.notes.includes("BEVERAGE")) {
			props.set('type', 'beverage');
		}
		usableProps.set('type', 'food')
		usableProps.set('limiter', it.fullness)
	}
	if (type == 'booze') {
		usable = true;
		props.set('quality', it.quality || '!')
		props.set('potency', it.inebriety)
		if (it.levelreq != 1) {
			props.set('level', it.levelreq)
		}
		usableProps.set('type', 'booze')
		usableProps.set('limiter', it.inebriety)
	}
	if (type == 'spleen item') {
		props.set('quality', it.quality || '!')
		props.set('toxicity', it.spleen)
		if (it.levelreq != 1) {
			props.set('level', it.levelreq)
		}
		usableProps.set('type', 'spleen')
		usableProps.set('limiter', it.spleen)
	}
	if (type.startsWith('combat item')) {
		usable = true
		usableProps.set('type', 'combat')
	}
	if (type == 'familiar') {
		usableProps.set('type', 'familiar');
		const familiars = Familiar.all().filter(x => x.hatchling == it.name);
		if (familiars.length > 0) {
			const familiar = familiars[0];
			props.set('hatch', familiar);
			usableProps.set('becomes', familiar);
		}
	}
	const outfits = Object.values(allNormalOutfits()).filter(x => outfitPieces(x).includes(it));
	if (outfits.length > 0) {
		const outfit = outfits[0];
		props.set('outfit', outfit);
		props.set('pieces', outfitPieces(outfit).length);
	}
	if (!it.tradeable) {
		props.set('notrade', 1);
	}
	if (it.discardable) {
		const price = autosellPrice(it);
		if (price > 0) {
			props.set('autosell', price);
		}
	} else {
		props.set('autosell', 0)
	}
	if (booleanModifier(it, Modifier.get('Lasts Until Rollover'))) {
		props.set('eod', 1)
	} else if (it.quest) {
		props.set('quest', 1)
	}
	if (it.pasteable) {
		props.set('paste', 1)
	}
	if (it.smithable) {
		props.set('smith', 1)
	}
	if (it.cookable) {
		props.set('cook', 1)
	}
	if (it.mixable) {
		props.set('cocktail', 1)
	}
	if (booleanModifier(it, Modifier.get('Single Equip'))) {
		props.set('limit', 1)
	}
	if (effect != '') {
		props.set('enchantment', replaceElements(effect).replace(/<br>$/, ''));
	}
	const potEffect = stringModifier(it, Modifier.get("Effect"));
	const isConsumable = ['food', 'booze', 'spleen item'].includes(type);
	if (potEffect != "") {
		props.set('effect', potEffect)
		const duration = numericModifier(it, Modifier.get("Effect Duration"));
		props.set('duration', duration)
		var eff = isConsumable ? 'posteffect' : 'effect'
		usableProps.set(eff, makeTemplate('acquireEffect', new Map([['effect', potEffect], ['duration', duration]]), false))
	}
	if (it.attributes.includes('perishable')) {
		props.set('note1', 'This item is perishable, and will become less good after Crimbo is over.');
	}
	if (usable) {
		usableProps.set('text', '{{NeedsText}}')
		const advs = it.adventures;
		if (advs && advs !== "0") {
			usableProps.set("adv", advs);
		}
		const mus = it.muscle;
		if (mus && mus !== "0") {
			usableProps.set("mus", "gain " + mus);
		}
		const mys = it.mysticality;
		if (mys && mys !== "0") {
			usableProps.set("mys", "gain " + mys);
		}
		const mox = it.moxie;
		if (mox && mox !== "0") {
			usableProps.set("mox", "gain " + mox);
		}
	}

	var wikiTitle = encodedWikiName(it);
	
	var data_link = `https://wiki.kingdomofloathing.com/index.php?title=Data:${wikiTitle}&action=edit`;
	printHtml(`<a href="${data_link}">${data_link}</a>`)
	print();
	var text = makeTemplate('{{{format}}}', props, true, true);
	text = `<includeonly>${text}</includeonly><noinclude>{{{{FULLPAGENAME}}|format=item/meta}}</noinclude>`
	printHtml(text.replace(/</g, '&lt;'));
	print();

	var link = `https://wiki.kingdomofloathing.com/index.php?title=${wikiTitle}&action=edit`
	printHtml(`<a href="${link}">${link}</a>`)
	print();
	var text = `{{item}}

	==Obtained From==
	${itemObtainedFrom(it)}${usable ? `

	==When ${isConsumable ? 'Consumed' : 'Used'}==
	${makeTemplate('useitem', usableProps, true)}` : ''}

	{{Collection|${id}}}`
	printHtml(text.replace(/</g, '&lt;'));
	print();
}

function effect(id) {
	var eff = Effect.get(id);
	var page = visitUrl("desc_effect.php?whicheffect=" + eff.descid);
	var desc = page.match("<blockquote>([^]+)</blockquote>");
	if (desc && desc.length > 1) {
		desc = desc[1]
	} else {
		print("Failed to find description");
		print(page)
		return;
	}
	var effect = page.match("<font color=blue><b>(.+?)</b></font>");
	if (effect && effect.length > 1) {
		effect = effect[1]
	} else {
		print("Failed to find effect");
		print(page)
		effect = ""
	}

	var wikiTitle = encodedWikiName(eff);
	
	var data_link = `https://wiki.kingdomofloathing.com/index.php?title=Data:${wikiTitle}&action=edit`;
	printHtml(`<a href="${data_link}">${data_link}</a>`)
	print();
	var text = `<includeonly>{{{{{format}}}|
	name=${eff.name}|
	image=${replaceImage(eff.image)}|
	effectid=${id}|
	descid=${eff.descid}|
	desc=${desc}|
	effect=${replaceElements(effect)}|
	{{{1|}}}}}</includeonly><noinclude>{{{{FULLPAGENAME}}|format=effect/meta}}</noinclude>`
	printHtml(text.replace(/</g, '&lt;'));
	print();

	var obtain = eff.all.map(x => convertEffectSourceToWikiString(x))
	
	var link = `https://wiki.kingdomofloathing.com/index.php?title=${wikiTitle}&action=edit`
	printHtml(`<a href="${link}">${link}</a>`)
	print();
	var text = `{{effect}}
	
	==Obtained From==
	${obtain.length > 0 ? obtain.join('\n') : "*[[AAAAAAAAAAA]] (X Adventures)"}`
	printHtml(text.replace(/</g, '&lt;'));
	print();
}

function convertEffectSourceToWikiString(source) {
	for (let start of ["use 1 ", "eat 1 ", "drink 1 ", "chew 1 "]) {
		if (source.startsWith(start)) {
			var item = Item.get(source.slice(start.length));
			var turns = toInt(numericModifier(item, Modifier.get("Effect Duration")));
			var wikiName = urlDecode(encodedWikiName(item)).replaceAll("_", " ");
			return `*${wikiLink(wikiName, item.name)} (${turns} Adventures)`;
		}
	}
	if (source.startsWith("cast 1 ")) {
		var sk = source.slice(7);
		if (sk.includes(" ^ ")) {
			sk = sk.slice(0, sk.indexOf(" ^ "))
		}
		var skill = Skill.get(sk);
		var turns = turnsPerCast(skill);
		var wikiName = urlDecode(encodedWikiName(skill)).replaceAll("_", " ");
		return `*${wikiLink(wikiName, skill.name)} (${turns} Adventures)`;
	}
	return `*[[AAAAAAAAAAA]] (X Adventures) [${source}]`;
}

function encodedWikiName(source) {
	return toWikiUrl(source).split("/").at(-1);
}

function wikiLink(wikiName, name) {
	// wiki name always starts with an uppercase
	const testName = name.substr(0, 1).toUpperCase() + name.substring(1);
	if (testName === wikiName) {
		return `[[${name}]]`;
	}
	return `[[${wikiName}|${name}]]`;
}

function main(args) {
	const [type, id] = args.split(" ");
	if (type == "effect") {
		effect(id);
	} else if (type == "item") {
		item(id)
	} else if (type == "skill") {
		skill(id)
	} else {
		print("unknown type");
	}
}

module.exports.main = main
