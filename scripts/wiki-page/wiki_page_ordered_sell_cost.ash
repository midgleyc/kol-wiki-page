record entries { string key; int value; };

entries[int] sell_cost_entries(coinmaster cm, item it) {
	entries[int] ret;
	int index = 0;
	foreach key, value in sell_cost(cm, it) {
		entries en;
		en.key = key;
		en.value = value; 
		ret[index++] = en;
	}
	return ret;
}
