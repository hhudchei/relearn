'use client';

import React, { useState, useEffect } from 'react';
import { db, Tag } from '@/utils/db';
import { useAppShell } from '@/components/AppShell';

export default function TagManagerPage() {
  const { showToast, tags, refreshTags } = useAppShell();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [editingTag, setEditingTag] = useState<Tag | null>(null);

  // Form State
  const [tagName, setTagName] = useState('');
  const [selectedColor, setSelectedColor] = useState<string>('primary');
  const [selectedIcon, setSelectedIcon] = useState('science');

  // Predefined color presets (with display hex codes)
  const colorsList: { key: string; hex: string }[] = [
    { key: 'primary', hex: '#3c5aaa' },   // calm blue
    { key: 'secondary', hex: '#49654d' }, // green
    { key: 'tertiary', hex: '#715c00' },  // yellow/gold
    { key: 'outline', hex: '#747682' },   // slate grey
    { key: 'error', hex: '#ba1a1a' }      // error red
  ];

  // Predefined icons list
  const iconsList = [
    'science', 'calculate', 'history_edu', 'menu_book', 'language',
    'computer', 'palette', 'music_note', 'fitness_center', 'star'
  ];

  const handleSaveTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tagName.trim()) {
      showToast('Tag name is required', 'error');
      return;
    }

    try {
      const tagToSave: Tag = {
        id: editingTag?.id || crypto.randomUUID(),
        name: tagName.trim(),
        icon: selectedIcon,
        color: selectedColor,
        created_at: editingTag?.created_at || new Date().toISOString()
      };

      await db.tags.save(tagToSave);
      await refreshTags(); // update global context tags
      
      showToast(editingTag ? 'Tag updated!' : 'Tag created!', 'success');
      
      // Reset form
      setTagName('');
      setSelectedColor('primary');
      setSelectedIcon('science');
      setEditingTag(null);
    } catch (e) {
      console.error('Error saving tag:', e);
      showToast('Failed to save tag', 'error');
    }
  };

  const handleEditClick = (tag: Tag) => {
    setEditingTag(tag);
    setTagName(tag.name);
    setSelectedColor(tag.color);
    setSelectedIcon(tag.icon);
    showToast(`Editing tag: ${tag.name}`, 'info');
  };

  const handleDeleteTag = async (id: string, name: string) => {
    try {
      // Don't allow deleting default tag keys if you want, but simple delete is fine
      await db.tags.delete(id);
      await refreshTags();
      showToast(`Deleted tag: ${name}`, 'info');
      
      if (editingTag?.id === id) {
        setEditingTag(null);
        setTagName('');
      }
    } catch (e) {
      console.error('Error deleting tag:', e);
      showToast('Failed to delete tag', 'error');
    }
  };

  const filteredTags = tags.filter((tag) =>
    tag.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Helper classes for tag rendering
  const getTagStyleDetails = (colorVal: string) => {
    if (colorVal.startsWith('#')) {
      return {
        style: {
          backgroundColor: `${colorVal}26`, // ~15% opacity background
          color: colorVal,
          borderColor: `${colorVal}40`
        },
        className: 'border'
      };
    }
    
    switch (colorVal) {
      case 'primary': return { className: 'bg-[#3c5aaa]/20 text-[#3c5aaa] border-[#3c5aaa]/10 border' };
      case 'secondary': return { className: 'bg-[#49654d]/20 text-[#49654d] border-[#49654d]/10 border' };
      case 'tertiary': return { className: 'bg-[#715c00]/20 text-[#715c00] border-[#715c00]/10 border' };
      case 'outline': return { className: 'bg-[#747682]/20 text-[#747682] border-[#747682]/10 border' };
      case 'error': return { className: 'bg-[#ba1a1a]/20 text-[#ba1a1a] border-[#ba1a1a]/10 border' };
      default: return { className: 'bg-slate-100 text-slate-600 border-slate-200 border' };
    }
  };

  return (
    <div className="max-w-[1140px] mx-auto px-gutter py-8 flex flex-col gap-8 animate-fade-in">
      {/* Page Header */}
      <div>
        <h2 className="font-headline-lg text-2xl font-bold text-primary font-epilogue">Tag Manager</h2>
        <p className="font-body-md text-sm text-on-surface-variant mt-1">Organize your study topics with colors and icons.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Search & Existing Tags */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* Search bar */}
          <div className="relative w-full">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <span className="material-symbols-outlined text-outline">search</span>
            </div>
            <input
              className="w-full pl-12 pr-4 py-3 bg-surface-container-low text-on-surface text-sm border-0 border-b-2 border-transparent focus:ring-0 focus:border-primary rounded-xl transition-colors placeholder:text-outline-variant outline-none shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)]"
              placeholder="Search tags..."
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Existing Tags Box */}
          <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-soft">
            <h3 className="font-headline-md text-base font-bold text-on-surface mb-6 font-epilogue">Existing Tags</h3>
            
            <div className="flex flex-col gap-2">
              {filteredTags.length === 0 ? (
                <p className="text-center text-outline py-8 text-sm font-semibold">No tags match your search.</p>
              ) : (
                filteredTags.map((tag) => (
                  <div
                    key={tag.id}
                    className="flex items-center justify-between p-3.5 rounded-xl hover:bg-slate-50 transition-colors group border border-transparent hover:border-slate-100"
                  >
                    <div className="flex items-center gap-4">
                      {(() => {
                        const styleDetails = getTagStyleDetails(tag.color);
                        return (
                          <div 
                            className={`w-10 h-10 rounded-full flex items-center justify-center ${styleDetails.className}`}
                            style={styleDetails.style}
                          >
                            <span className="material-symbols-outlined text-lg icon-fill">{tag.icon}</span>
                          </div>
                        );
                      })()}
                      <span className="font-label-md text-sm font-semibold text-on-surface">{tag.name}</span>
                    </div>

                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleEditClick(tag)}
                        className="p-2 text-outline hover:text-primary transition-colors rounded-full hover:bg-slate-100"
                        title="Edit Tag"
                      >
                        <span className="material-symbols-outlined text-base">edit</span>
                      </button>
                      <button
                        onClick={() => handleDeleteTag(tag.id, tag.name)}
                        className="p-2 text-outline hover:text-error transition-colors rounded-full hover:bg-error-container/20"
                        title="Delete Tag"
                      >
                        <span className="material-symbols-outlined text-base">delete</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Create / Edit Tag Form */}
        <div className="lg:col-span-5">
          <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-soft sticky top-24">
            <h3 className="font-headline-md text-base font-bold text-on-surface mb-6 font-epilogue">
              {editingTag ? 'Edit Tag' : 'Create New Tag'}
            </h3>
            
            <form onSubmit={handleSaveTag} className="flex flex-col gap-6">
              {/* Tag Name Input */}
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-2">Tag Name</label>
                <input
                  className="w-full px-4 py-3 rounded-xl bg-surface-container-low text-on-surface text-sm border-0 border-b-2 border-transparent focus:ring-0 focus:border-primary transition-all outline-none"
                  placeholder="e.g. Chemistry"
                  type="text"
                  value={tagName}
                  onChange={(e) => setTagName(e.target.value)}
                  maxLength={20}
                />
              </div>

              {/* Color Selection Presets */}
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-3">Color</label>
                <div className="flex gap-3 items-center flex-wrap">
                  {colorsList.map((color) => (
                    <button
                      key={color.key}
                      type="button"
                      onClick={() => setSelectedColor(color.key)}
                      style={{ backgroundColor: color.hex }}
                      className={`w-9 h-9 rounded-full cursor-pointer hover:scale-105 transition-transform ${
                        selectedColor === color.key ? 'ring-4 ring-offset-2 ring-primary' : ''
                      }`}
                      title={color.key}
                    />
                  ))}
                  
                  {/* Divider */}
                  <div className="w-[1px] h-6 bg-slate-200 mx-1"></div>
                  
                  {/* Custom Color Wheel Picker */}
                  <div className="relative flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!selectedColor.startsWith('#')) {
                          setSelectedColor('#3c5aaa');
                        }
                        document.getElementById('custom-color-picker')?.click();
                      }}
                      style={{
                        background: selectedColor.startsWith('#')
                          ? selectedColor
                          : 'linear-gradient(to right, red, orange, yellow, green, blue, indigo, violet)'
                      }}
                      className={`w-9 h-9 rounded-full cursor-pointer hover:scale-105 transition-transform border border-slate-200 flex items-center justify-center ${
                        selectedColor.startsWith('#') ? 'ring-4 ring-offset-2 ring-primary' : ''
                      }`}
                      title="Custom Color"
                    >
                      <span className="material-symbols-outlined text-sm text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]">
                        colorize
                      </span>
                    </button>
                    <input
                      id="custom-color-picker"
                      type="color"
                      value={selectedColor.startsWith('#') ? selectedColor : '#3c5aaa'}
                      onChange={(e) => setSelectedColor(e.target.value)}
                      className="absolute w-0 h-0 opacity-0 pointer-events-none"
                    />
                    {selectedColor.startsWith('#') && (
                      <input
                        id="custom-hex-input"
                        type="text"
                        value={selectedColor}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val.startsWith('#') && val.length <= 7) {
                            setSelectedColor(val);
                          } else if (!val.startsWith('#') && val.length <= 6) {
                            setSelectedColor('#' + val);
                          }
                        }}
                        className="w-20 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs font-mono text-slate-600 outline-none focus:ring-1 focus:ring-primary focus:border-primary uppercase"
                        placeholder="#HEX"
                        title="Enter hex code"
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* Icon selection grid */}
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-3">Icon</label>
                <div className="grid grid-cols-5 gap-3">
                  {iconsList.map((iconName) => (
                    <button
                      key={iconName}
                      type="button"
                      onClick={() => setSelectedIcon(iconName)}
                      className={`aspect-square rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                        selectedIcon === iconName
                          ? 'bg-primary text-on-primary ring-2 ring-primary ring-offset-1 font-bold'
                          : 'bg-slate-50 text-slate-400 hover:bg-slate-100 hover:text-slate-600'
                      }`}
                    >
                      <span className="material-symbols-outlined text-lg icon-fill">{iconName}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Preview badge */}
              <div className="mt-2 p-4 rounded-xl bg-slate-50 flex items-center justify-center border border-slate-100">
                {(() => {
                  const styleDetails = getTagStyleDetails(selectedColor);
                  return (
                    <div 
                      style={styleDetails.style}
                      className={`flex items-center gap-1.5 px-4 py-2 rounded-full font-semibold text-xs shadow-sm ${styleDetails.className}`}
                    >
                      <span className="material-symbols-outlined text-sm icon-fill">{selectedIcon}</span>
                      <span>{tagName.trim() || 'Tag Preview'}</span>
                    </div>
                  );
                })()}
              </div>

              {/* Submit Buttons */}
              <div className="flex gap-3">
                {editingTag && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTag(null);
                      setTagName('');
                      setSelectedColor('primary');
                      setSelectedIcon('science');
                    }}
                    className="flex-1 py-3.5 rounded-full border border-slate-200 text-on-surface hover:bg-slate-50 font-semibold text-sm active:scale-95 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-grow py-3.5 rounded-full bg-primary text-on-primary font-semibold text-sm hover:opacity-90 transition-opacity active:scale-[0.98] cursor-pointer"
                >
                  {editingTag ? 'Save Tag' : 'Create Tag'}
                </button>
              </div>
            </form>
          </div>
        </div>

      </div>
    </div>
  );
}
