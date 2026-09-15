const TaskFilters = (() => {
  function filterTasks(searchTerm) {
    const query = searchTerm.trim().toLocaleLowerCase();
    const cards = [...document.querySelectorAll('#task-list .task-card')];
    let matches = 0;

    cards.forEach((card) => {
      const isMatch = !query || card.textContent.toLocaleLowerCase().includes(query);
      card.classList.toggle('hidden', !isMatch);
      if (isMatch) matches += 1;
    });

    document.getElementById('search-empty-state').classList.toggle('hidden', matches !== 0);
  }

  return { filterTasks };
})();
