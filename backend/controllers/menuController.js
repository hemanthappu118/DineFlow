const Category = require('../models/Category');
const MenuItem = require('../models/MenuItem');

// ==================== CATEGORIES ====================

const getCategories = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.activeOnly === 'true') {
      filter.isActive = true;
    }
    const categories = await Category.find(filter).sort({ displayOrder: 1, name: 1 });
    res.json({ success: true, categories });
  } catch (error) {
    next(error);
  }
};

const createCategory = async (req, res, next) => {
  try {
    const { name, description, image, displayOrder, isActive } = req.body;
    const category = await Category.create({
      name,
      description,
      image,
      displayOrder: displayOrder ?? 0,
      isActive: isActive ?? true,
    });
    res.status(201).json({
      success: true,
      message: 'Category created successfully.',
      category,
    });
  } catch (error) {
    next(error);
  }
};

const updateCategory = async (req, res, next) => {
  try {
    const category = await Category.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }
    res.json({
      success: true,
      message: 'Category updated successfully.',
      category,
    });
  } catch (error) {
    next(error);
  }
};

const deleteCategory = async (req, res, next) => {
  try {
    const linkedItems = await MenuItem.countDocuments({ category: req.params.id });
    if (linkedItems > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete category because ${linkedItems} menu item(s) belong to it.`,
      });
    }
    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }
    res.json({ success: true, message: 'Category deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

// ==================== MENU ITEMS ====================

const getMenuItems = async (req, res, next) => {
  try {
    const {
      search,
      category,
      cuisine,
      isVeg,
      isPopular,
      minPrice,
      maxPrice,
      availableOnly,
      sort,
    } = req.query;

    const filter = {};

    if (category && category !== 'all') {
      filter.category = category;
    }
    if (cuisine && cuisine !== 'all') {
      filter.cuisine = cuisine;
    }
    if (isVeg === 'true') filter.isVeg = true;
    if (isVeg === 'false') filter.isVeg = false;
    if (isPopular === 'true') filter.isPopular = true;
    if (availableOnly === 'true') filter.isAvailable = true;

    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = {};
      if (minPrice !== undefined && minPrice !== '') filter.price.$gte = Number(minPrice);
      if (maxPrice !== undefined && maxPrice !== '') filter.price.$lte = Number(maxPrice);
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { name: regex },
        { description: regex },
        { cuisine: regex },
        { tags: regex },
      ];
    }

    let sortOption = { isPopular: -1, createdAt: -1 };
    if (sort === 'popular') sortOption = { isPopular: -1, price: 1 };
    if (sort === 'price_asc') sortOption = { price: 1 };
    if (sort === 'price_desc') sortOption = { price: -1 };
    if (sort === 'name_asc') sortOption = { name: 1 };

    const items = await MenuItem.find(filter)
      .populate('category', 'name')
      .sort(sortOption);

    res.json({ success: true, count: items.length, items });
  } catch (error) {
    next(error);
  }
};

const getMenuItemById = async (req, res, next) => {
  try {
    const item = await MenuItem.findById(req.params.id).populate('category', 'name description');
    if (!item) {
      return res.status(404).json({ success: false, message: 'Menu item not found.' });
    }
    res.json({ success: true, item });
  } catch (error) {
    next(error);
  }
};

const createMenuItem = async (req, res, next) => {
  try {
    const {
      name,
      description,
      price,
      cuisine = 'Indian',
      category,
      isAvailable,
      isVeg,
      isPopular,
      spiceLevel = 'Medium',
      ingredientsText = '',
      preparationTime,
      tags,
      image,
    } = req.body;

    // Uploaded file takes precedence over manual image URL
    const imagePath = req.file ? `/uploads/${req.file.filename}` : image || '';

    const parsedTags =
      typeof tags === 'string'
        ? tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        : Array.isArray(tags)
        ? tags
        : [];

    const item = await MenuItem.create({
      name,
      description,
      price: Number(price),
      cuisine,
      category,
      image: imagePath,
      isAvailable: isAvailable === undefined ? true : isAvailable === 'true' || isAvailable === true,
      isVeg: isVeg === undefined ? true : isVeg === 'true' || isVeg === true,
      isPopular: isPopular === 'true' || isPopular === true,
      spiceLevel,
      ingredientsText,
      preparationTime: preparationTime ? Number(preparationTime) : 15,
      tags: parsedTags,
    });

    const populated = await item.populate('category', 'name');
    res.status(201).json({
      success: true,
      message: 'Menu item created successfully.',
      item: populated,
    });
  } catch (error) {
    next(error);
  }
};

const updateMenuItem = async (req, res, next) => {
  try {
    const updates = { ...req.body };

    if (req.file) {
      updates.image = `/uploads/${req.file.filename}`;
    }
    if (updates.price !== undefined) updates.price = Number(updates.price);
    if (updates.preparationTime !== undefined) {
      updates.preparationTime = Number(updates.preparationTime);
    }
    if (updates.isAvailable !== undefined) {
      updates.isAvailable = updates.isAvailable === 'true' || updates.isAvailable === true;
    }
    if (updates.isVeg !== undefined) {
      updates.isVeg = updates.isVeg === 'true' || updates.isVeg === true;
    }
    if (updates.isPopular !== undefined) {
      updates.isPopular = updates.isPopular === 'true' || updates.isPopular === true;
    }
    if (typeof updates.tags === 'string') {
      updates.tags = updates.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
    }

    const item = await MenuItem.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).populate('category', 'name');

    if (!item) {
      return res.status(404).json({ success: false, message: 'Menu item not found.' });
    }

    res.json({
      success: true,
      message: 'Menu item updated successfully.',
      item,
    });
  } catch (error) {
    next(error);
  }
};

const deleteMenuItem = async (req, res, next) => {
  try {
    const item = await MenuItem.findByIdAndDelete(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Menu item not found.' });
    }
    res.json({ success: true, message: 'Menu item deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getMenuItems,
  getMenuItemById,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
};
