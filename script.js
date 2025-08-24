(function(){
  const LS_KEYS = {LISTS:'todo_lists_v1', TASKS:'todo_tasks_v1'};
  let lists = [], tasks = [], selectedListId = null, filter = 'all';

  // Generate unique id
  const uid = ()=> Date.now().toString(36) + Math.random().toString(36).slice(2,6);

  // Load from localStorage
  function load(){
    try{
      lists = JSON.parse(localStorage.getItem(LS_KEYS.LISTS)) || [];
      tasks = JSON.parse(localStorage.getItem(LS_KEYS.TASKS)) || [];
    } catch(e){
      lists = []; tasks = [];
    }
  }
  // Save to localStorage
  function save(){
    localStorage.setItem(LS_KEYS.LISTS, JSON.stringify(lists));
    localStorage.setItem(LS_KEYS.TASKS, JSON.stringify(tasks));
  }

  // Create default lists
  function ensureDefaults(){
    if(!lists.length){
      lists.push({id:uid(), name:'Inbox', createdAt:Date.now()});
      lists.push({id:uid(), name:'Personal', createdAt:Date.now()});
      lists.push({id:uid(), name:'Work', createdAt:Date.now()});
      save();
    }
  }

  // Render all lists
  function renderLists(){
    const ul = document.getElementById('lists');
    ul.innerHTML = '';
    lists.forEach(l =>{
      const li = document.createElement('li');
      li.tabIndex = 0; li.dataset.id = l.id; li.textContent = l.name;
      if(l.id === selectedListId) li.classList.add('active');

      // Delete button
      const del = document.createElement('button');
      del.className='icon'; del.title='delete list'; del.innerHTML='✕';
      del.addEventListener('click', (ev)=>{ ev.stopPropagation(); removeList(l.id); });

      // Rename button
      const rename = document.createElement('button');
      rename.className='icon'; rename.title='rename'; rename.innerHTML='✎';
      rename.addEventListener('click',(ev)=>{ ev.stopPropagation(); renameListPrompt(l.id); });

      const wrapper = document.createElement('div');
      wrapper.style.display='flex'; wrapper.style.gap='8px';
      wrapper.appendChild(rename); wrapper.appendChild(del);
      li.appendChild(wrapper);

      li.addEventListener('click', ()=> selectList(l.id));
      ul.appendChild(li);
    });

    // Update dropdown in task form
    const sel = document.getElementById('taskListSelect'); sel.innerHTML='';
    lists.forEach(l=>{
      const opt=document.createElement('option');
      opt.value=l.id; opt.textContent=l.name;
      sel.appendChild(opt);
    });
  }

  // Render tasks
  function renderTasks(){
    const out = document.getElementById('taskList'); out.innerHTML='';
    let visible = tasks.filter(t=> t.listId===selectedListId);
    if(filter === 'active') visible = visible.filter(t=>!t.completed);
    if(filter === 'completed') visible = visible.filter(t=>t.completed);

    // Sorting: incomplete → due date → createdAt
    visible.sort((a,b)=>{
      if(a.completed !== b.completed) return a.completed ? 1 : -1;
      const ad = a.dueAt || '9999-12-31T23:59';
      const bd = b.dueAt || '9999-12-31T23:59';
      if(ad!==bd) return ad < bd ? -1:1;
      return a.createdAt - b.createdAt;
    });

    visible.forEach(t=>{
      const li = document.createElement('li');
      li.className='task' + (t.completed? ' completed':'');
      const left = document.createElement('div'); left.className='left';

      // Title + checkbox
      const top = document.createElement('div');
      top.style.display='flex'; top.style.alignItems='center'; top.style.gap='10px';
      const cb = document.createElement('input');
      cb.type='checkbox'; cb.checked = !!t.completed;
      cb.addEventListener('change', ()=> toggleComplete(t.id));
      const title = document.createElement('div');
      title.className='title'; title.textContent = t.title;
      top.appendChild(cb); top.appendChild(title);
      left.appendChild(top);

      // Description
      if(t.description) {
        const p = document.createElement('div');
        p.className='meta'; p.textContent = t.description;
        left.appendChild(p);
      }

      // Dates
      const meta = document.createElement('div');
      meta.className='meta'; meta.style.display='flex'; meta.style.gap='8px';
      if(t.dueAt){
        const s = document.createElement('small');
        s.className='tag'; s.textContent = formatDate(t.dueAt);
        meta.appendChild(s);
      }
      meta.appendChild(document.createElement('small')).textContent = 'Created: '+ new Date(t.createdAt).toLocaleString();
      left.appendChild(meta);

      // Controls
      const controls = document.createElement('div'); controls.className='controls';
      const edit = document.createElement('button');
      edit.className='icon'; edit.innerHTML='✎'; edit.title='Edit';
      edit.addEventListener('click', ()=> startEdit(t.id));
      const del = document.createElement('button');
      del.className='icon'; del.innerHTML='🗑'; del.title='Delete';
      del.addEventListener('click', ()=> deleteTask(t.id));
      controls.appendChild(edit); controls.appendChild(del);

      li.appendChild(left); li.appendChild(controls);
      out.appendChild(li);
    });
  }

  // Select list
  function selectList(id){
    selectedListId = id;
    document.getElementById('currentListName').textContent =
      lists.find(l=>l.id===id)?.name || 'List';
    renderLists(); renderTasks();
  }

  // Add list
  function addList(){
    const name = document.getElementById('newListName').value.trim();
    if(!name) return;
    const newL = {id:uid(), name, createdAt:Date.now()};
    lists.push(newL); save();
    document.getElementById('newListName').value='';
    renderLists(); selectList(newL.id);
  }

  // Rename list
  function renameListPrompt(id){
    const l = lists.find(x=>x.id===id);
    if(!l) return;
    const newName = prompt('Rename list', l.name);
    if(newName && newName.trim()){
      l.name = newName.trim();
      save(); renderLists();
      document.getElementById('currentListName').textContent = l.name;
    }
  }

  // Remove list (tasks moved to inbox)
  function removeList(id){
    if(!confirm('Delete this list? Tasks will be moved to Inbox.')) return;
    const inbox = lists[0];
    tasks = tasks.map(t=> t.listId===id ? {...t, listId: inbox.id} : t);
    lists = lists.filter(l=> l.id !== id);
    if(selectedListId===id) selectedListId = inbox.id;
    save(); renderLists(); renderTasks();
  }

  // Add or update task
  function addOrUpdateTask(){
    const title = document.getElementById('taskTitle').value.trim();
    if(!title){ alert('Please add a task title'); return; }
    const desc = document.getElementById('taskDesc').value.trim();
    const due = document.getElementById('taskDue').value || '';
    const listId = document.getElementById('taskListSelect').value || selectedListId;
    const btn = document.getElementById('addTaskBtn');
    const editId = btn.dataset.editId || '';

    if(editId){
      const t = tasks.find(x=>x.id===editId);
      if(!t) return;
      t.title = title; t.description = desc; t.dueAt = due; t.listId = listId; t.updatedAt = Date.now();
      btn.textContent='Add Task'; delete btn.dataset.editId;
    } else {
      const newT = { id: uid(), title, description:desc, dueAt:due, completed:false, listId, createdAt:Date.now() };
      tasks.push(newT);
    }

    document.getElementById('taskTitle').value='';
    document.getElementById('taskDesc').value='';
    document.getElementById('taskDue').value='';
    save(); renderTasks(); renderLists();
  }

  // Edit task
  function startEdit(id){
    const t = tasks.find(x=>x.id===id);
    if(!t) return;
    document.getElementById('taskTitle').value = t.title || '';
    document.getElementById('taskDesc').value = t.description || '';
    document.getElementById('taskDue').value = t.dueAt || '';
    document.getElementById('taskListSelect').value = t.listId || selectedListId;
    const btn = document.getElementById('addTaskBtn');
    btn.textContent='Update Task'; btn.dataset.editId = id;
    window.scrollTo({top:0,behavior:'smooth'});
  }

  // Toggle complete
  function toggleComplete(id){
    const t = tasks.find(x=>x.id===id);
    if(!t) return;
    t.completed = !t.completed;
    save(); renderTasks();
  }

  // Delete task
  function deleteTask(id){
    if(!confirm('Delete this task?')) return;
    tasks = tasks.filter(x=>x.id!==id);
    save(); renderTasks();
  }

  function formatDate(s){
    try{ const d=new Date(s); return d.toLocaleString(); }
    catch(e){ return s; }
  }

  function setFilter(f){ filter=f; renderTasks(); }

  // Event bindings
  function bind(){
    document.getElementById('addListBtn').addEventListener('click', addList);
    document.getElementById('newListName').addEventListener('keyup', (e)=>{ if(e.key==='Enter') addList(); });
    document.getElementById('addTaskBtn').addEventListener('click', addOrUpdateTask);
    document.getElementById('filterAll').addEventListener('click', ()=> setFilter('all'));
    document.getElementById('filterActive').addEventListener('click', ()=> setFilter('active'));
    document.getElementById('filterCompleted').addEventListener('click', ()=> setFilter('completed'));
  }

  // Init app
  function init(){
    load(); ensureDefaults(); bind();
    if(!selectedListId) selectedListId = lists[0].id;
    renderLists(); renderTasks();
  }
  init();

  window.TodoApp = {lists, tasks};
})();
